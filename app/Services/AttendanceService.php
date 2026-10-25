<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\Setting;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class AttendanceService
{
    /** @var list<int>|null */
    private ?array $weekend = null;

    /**
     * Collapse a user's entries for one day (manual + device) into a single summary:
     * earliest check-in, latest check-out, and how late / early they were.
     *
     * @param  Collection<int, Attendance>  $entries
     * @return array<string, mixed>
     */
    public function summarize(User $user, string $date, Collection $entries): array
    {
        $checkIn = $entries->pluck('check_in')->filter()->min();
        $checkOut = $entries->pluck('check_out')->filter()->max();

        $lateMinutes = 0;
        $earlyMinutes = 0;

        if ($checkIn) {
            $limit = Carbon::parse($date.' '.$user->shift_start)->addMinutes(config('hr.late_grace_minutes'));
            $lateMinutes = max(0, (int) $limit->diffInMinutes($checkIn, false));
        }

        if ($checkOut) {
            $end = Carbon::parse($date.' '.$user->shift_end);
            $earlyMinutes = max(0, (int) $checkOut->diffInMinutes($end, false));
        }

        return [
            'date' => $date,
            'check_in' => $checkIn?->format('H:i'),
            'check_out' => $checkOut?->format('H:i'),
            'is_late' => $lateMinutes > 0,
            'late_minutes' => $lateMinutes,
            'is_early_out' => $earlyMinutes > 0,
            'early_minutes' => $earlyMinutes,
            'sources' => $entries->pluck('source')->unique()->values()->all(),
            'worked_minutes' => ($checkIn && $checkOut) ? (int) $checkIn->diffInMinutes($checkOut) : null,
        ];
    }

    /**
     * Daily summaries for every day in [from, to] that has at least one entry, keyed by date.
     *
     * @return Collection<string, array<string, mixed>>
     */
    public function summariesBetween(User $user, CarbonInterface $from, CarbonInterface $to): Collection
    {
        return $user->attendances()
            ->whereBetween('date', [$from->toDateString(), $to->toDateString()])
            ->get()
            ->groupBy(fn (Attendance $a) => $a->date->toDateString())
            ->map(fn (Collection $entries, string $date) => $this->summarize($user, $date, $entries));
    }

    /** @return list<int> ISO weekday numbers, loaded once per service instance. */
    private function weekendDays(): array
    {
        return $this->weekend ??= Setting::weekendDays();
    }

    public function isWeekend(CarbonInterface $date): bool
    {
        return in_array($date->dayOfWeekIso, $this->weekendDays(), true);
    }
}
