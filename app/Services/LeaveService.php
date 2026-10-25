<?php

namespace App\Services;

use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\User;
use Carbon\CarbonInterface;
use Carbon\CarbonPeriod;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class LeaveService
{
    public function __construct(private AttendanceService $attendance) {}

    /**
     * Working dates (Y-m-d) between two dates, skipping weekly off days and public holidays.
     *
     * @return list<string>
     */
    public function workingDates(CarbonInterface $start, CarbonInterface $end): array
    {
        $holidays = Holiday::whereBetween('date', [$start->toDateString(), $end->toDateString()])
            ->pluck('date')->map(fn ($d) => $d->toDateString())->all();

        $dates = [];
        foreach (CarbonPeriod::create($start, $end) as $day) {
            if (! $this->attendance->isWeekend($day) && ! in_array($day->toDateString(), $holidays, true)) {
                $dates[] = $day->toDateString();
            }
        }

        return $dates;
    }

    public function workingDays(CarbonInterface $start, CarbonInterface $end): int
    {
        return count($this->workingDates($start, $end));
    }

    /** Dates of an approved request that are processed as unpaid (the trailing days beyond the paid balance). @return list<string> */
    public function unpaidDates(LeaveRequest $request): array
    {
        $n = (int) ceil($request->unpaid_days);

        return $n > 0 ? array_slice($this->workingDates($request->start_date, $request->end_date), -$n) : [];
    }

    /**
     * What this person is entitled to in a calendar year. Joining mid-year gives a share of the yearly total by
     * days left in the year; a cap policy then limits it to what the periods since joining can hold, with the
     * joining period's cap scaled the same way.
     *
     * @return array{total: int|null, full: int|null, prorated: bool, note: string|null}
     */
    public function entitlement(User $user, LeaveType $type, int $year): array
    {
        $full = $type->days_per_year;
        if ($full === null) {
            return ['total' => null, 'full' => null, 'prorated' => false, 'note' => null];
        }

        $joined = $user->joining_date ? Carbon::parse($user->joining_date)->startOfDay() : null;
        $whole = ['total' => $full, 'full' => $full, 'prorated' => false, 'note' => null];
        if (! $type->prorate_on_joining || ! $joined || $joined->year < $year) {
            return $whole;
        }
        if ($joined->year > $year) {
            return ['total' => 0, 'full' => $full, 'prorated' => true, 'note' => 'Joins in '.$joined->year];
        }

        $yearStart = Carbon::create($year, 1, 1)->startOfDay();
        $yearEnd = Carbon::create($year, 12, 31)->startOfDay();
        $left = (int) $joined->diffInDays($yearEnd) + 1;
        $total = $this->round($full * $left / ((int) $yearStart->diffInDays($yearEnd) + 1), $type->proration_rounding);

        if ($type->hasCap()) {
            $capRoom = array_sum(array_map(fn ($key) => $this->periodCap($user, $type, $key), $this->periodKeys($type->period_cap_unit, $year)));
            $total = min($total, (int) $capRoom);
        }
        $total = min($total, $full);

        if ($total === $full) {
            return $whole;
        }

        return ['total' => $total, 'full' => $full, 'prorated' => true, 'note' => "Pro-rated from joining date {$joined->format('j M Y')}: {$total} of {$full} days"];
    }

    /** The cap for one period (month / quarter / half-year), scaled down for the period the person joined in. */
    public function periodCap(User $user, LeaveType $type, string $key): int
    {
        $cap = (int) $type->period_cap_days;
        $joined = $user->joining_date ? Carbon::parse($user->joining_date)->startOfDay() : null;
        if (! $type->prorate_on_joining || ! $joined) {
            return $cap;
        }

        [$start, $end] = $this->periodRange($key, $type->period_cap_unit);
        if ($joined->lte($start)) {
            return $cap;
        }
        if ($joined->gt($end)) {
            return 0;
        }

        return $this->round($cap * (((int) $joined->diffInDays($end)) + 1) / (((int) $start->diffInDays($end)) + 1), $type->proration_rounding);
    }

    private function round(float $value, string $mode): int
    {
        return (int) match ($mode) {
            'up' => ceil(round($value, 6)),
            'down' => floor(round($value, 6)),
            default => round($value),
        };
    }

    /** @return list<string> */
    private function periodKeys(string $unit, int $year): array
    {
        return match ($unit) {
            'month' => array_map(fn ($m) => sprintf('%d-%02d', $year, $m), range(1, 12)),
            'quarter' => array_map(fn ($q) => "{$year}-Q{$q}", range(1, 4)),
            'half_year' => ["{$year}-H1", "{$year}-H2"],
        };
    }

    /** @return array{0: Carbon, 1: Carbon} first and last day of a period key, both at start of day */
    private function periodRange(string $key, string $unit): array
    {
        if ($unit === 'month') {
            $start = Carbon::createFromFormat('Y-m-d', $key.'-01')->startOfDay();

            return [$start, $start->copy()->endOfMonth()->startOfDay()];
        }

        $isQuarter = $unit === 'quarter';
        [$year, $n] = explode($isQuarter ? '-Q' : '-H', $key);
        $start = Carbon::create((int) $year, $isQuarter ? ((int) $n - 1) * 3 + 1 : ((int) $n === 1 ? 1 : 7), 1)->startOfDay();

        return [$start, $start->copy()->addMonthsNoOverflow($isQuarter ? 2 : 5)->endOfMonth()->startOfDay()];
    }

    /** Bucket key for a date: 2026-10 (month), 2026-Q4 (quarter) or 2026-H2 (half_year). */
    public function periodKey(string $date, string $unit): string
    {
        $d = Carbon::parse($date);

        return match ($unit) {
            'month' => $d->format('Y-m'),
            'quarter' => $d->year.'-Q'.$d->quarter,
            'half_year' => $d->year.'-H'.($d->month <= 6 ? 1 : 2),
        };
    }

    /**
     * Days of this type already booked (pending or approved) per period bucket.
     *
     * @return array<string, int>
     */
    public function bookedByPeriod(User $user, LeaveType $type, int $year): array
    {
        $buckets = [];

        $user->leaveRequests()->where('leave_type_id', $type->id)->whereIn('status', ['pending', 'approved'])
            ->whereYear('start_date', $year)->get()
            ->each(function (LeaveRequest $r) use ($type, &$buckets) {
                foreach ($this->workingDates($r->start_date, $r->end_date) as $date) {
                    $key = $this->periodKey($date, $type->period_cap_unit);
                    $buckets[$key] = ($buckets[$key] ?? 0) + 1;
                }
            });

        return $buckets;
    }

    /** Whether the requested dates would push any period over this type's cap. @param list<string> $dates */
    public function exceedsCap(User $user, LeaveType $type, array $dates): bool
    {
        if (! $type->hasCap() || $dates === []) {
            return false;
        }

        $booked = $this->bookedByPeriod($user, $type, (int) substr($dates[0], 0, 4));
        $asked = [];
        foreach ($dates as $date) {
            $key = $this->periodKey($date, $type->period_cap_unit);
            $asked[$key] = ($asked[$key] ?? 0) + 1;
        }

        foreach ($asked as $key => $count) {
            if (($booked[$key] ?? 0) + $count > $this->periodCap($user, $type, $key)) {
                return true;
            }
        }

        return false;
    }

    /** Paid days already used or requested for a type in a year; the unpaid overflow doesn't eat into the balance. */
    private function booked(User $user, LeaveType $type, int $year, array $statuses): float
    {
        $rows = $user->leaveRequests()->where('leave_type_id', $type->id)->whereIn('status', $statuses)->whereYear('start_date', $year)->get();

        return $rows->sum('days') - $rows->sum('unpaid_days');
    }

    /**
     * Per active leave type: total allowance (null = unlimited), days used (approved), pending and left.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function balances(User $user, int $year): Collection
    {
        return LeaveType::where('is_active', true)->orderBy('id')->get()->map(function (LeaveType $type) use ($user, $year) {
            $used = $this->booked($user, $type, $year, ['approved']);
            $pending = $this->booked($user, $type, $year, ['pending']);
            $entitled = $this->entitlement($user, $type, $year);

            return [
                'id' => $type->id,
                'name' => $type->name,
                'is_paid' => $type->is_paid,
                'total' => $entitled['total'],
                'full_total' => $entitled['full'],
                'prorated' => $entitled['prorated'],
                'prorate_note' => $entitled['note'],
                'used' => $used,
                'pending' => $pending,
                'left' => $entitled['total'] === null ? null : max(0, $entitled['total'] - $used),
                'medical_after_days' => $type->medical_after_days,
                'requires_clearance' => $type->requires_clearance,
                'rules' => $type->ruleSummary(),
            ];
        });
    }

    /** Paid balance still free (used + pending subtracted); null when the type has no fixed total. */
    public function remaining(User $user, LeaveType $type, int $year): ?float
    {
        $total = $this->entitlement($user, $type, $year)['total'];
        if ($total === null) {
            return null;
        }

        return $total - $this->booked($user, $type, $year, ['approved', 'pending']);
    }
}
