<?php

namespace App\Services;

use App\Models\Facility;
use App\Models\FacilityGroup;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\User;
use Carbon\CarbonInterface;
use Carbon\CarbonPeriod;
use Illuminate\Support\Collection;

/**
 * Turns a facility's rules into counts.
 *
 * Daily:   units(day)   = ceil(enrolled people actually working that day / group_size), 0 on off days.
 * Monthly: units(month) = ceil(enrolled people / group_size).
 * "Working" means not on approved leave (when the facility has leave_reduces on).
 */
class FacilityService
{
    public function __construct(private AttendanceService $attendance, private LeaveService $leaves) {}

    /** Active employees not opted out, with joining dates so callers can filter by day. @return Collection<int, User> */
    public function candidates(Facility $facility): Collection
    {
        $excluded = $facility->excluded()->pluck('users.id');

        return User::where('is_active', true)->whereNotIn('id', $excluded)->orderBy('name')->get(['id', 'name', 'joining_date']);
    }

    /** @return Collection<int, LeaveRequest> */
    public function leaveBetween(CarbonInterface $from, CarbonInterface $to): Collection
    {
        return LeaveRequest::with('type:id,name')
            ->whereIn('status', ['approved', 'pending'])
            ->whereDate('start_date', '<=', $to)->whereDate('end_date', '>=', $from)
            ->get();
    }

    /** @return Collection<string, Holiday> keyed by Y-m-d */
    public function holidaysBetween(CarbonInterface $from, CarbonInterface $to): Collection
    {
        return Holiday::whereBetween('date', [$from->toDateString(), $to->toDateString()])->get()->keyBy(fn ($h) => $h->date->toDateString());
    }

    /**
     * Count for one day.
     *
     * @param  Collection<int, User>  $candidates
     * @param  Collection<int, LeaveRequest>  $leave
     * @param  Collection<string, Holiday>  $holidays
     * @param  Collection<int, FacilityGroup>  $groups
     * @return array<string, mixed>
     */
    public function day(Facility $facility, CarbonInterface $date, Collection $candidates, Collection $leave, Collection $holidays, Collection $groups): array
    {
        $key = $date->toDateString();
        $offReason = $holidays->get($key)?->name ?? ($this->attendance->isWeekend($date) ? 'Weekly off day' : null);

        $enrolled = $candidates->filter(fn (User $u) => ! $u->joining_date || $u->joining_date->lte($date))->values();
        $covering = $leave->filter(fn (LeaveRequest $l) => $date->between($l->start_date, $l->end_date));

        $approved = $covering->where('status', 'approved')->keyBy('user_id');
        $pending = $covering->where('status', 'pending')->pluck('user_id');

        $out = $facility->leave_reduces ? $enrolled->filter(fn (User $u) => $approved->has($u->id))->values() : collect();
        $present = $enrolled->reject(fn (User $u) => $out->contains('id', $u->id))->values();
        $maybeOut = $present->filter(fn (User $u) => $pending->contains($u->id))->values();

        $units = $offReason ? 0 : $this->countUnits($facility, $present, $groups);

        return [
            'date' => $key,
            'weekday' => $date->format('D'),
            'off_reason' => $offReason,
            'enrolled' => $enrolled->count(),
            'on_leave' => $out->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name, 'type' => $approved[$u->id]->type->name])->all(),
            'pending_leave' => $maybeOut->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name])->all(),
            'people' => $offReason ? [] : $present->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name])->all(),
            'units' => $units,
            'min_units' => $offReason ? 0 : $this->countUnits($facility, $present->reject(fn (User $u) => $maybeOut->contains('id', $u->id)), $groups),
            'cost' => $facility->unit_cost !== null ? round($units * $facility->unit_cost, 2) : null,
        ];
    }

    /**
     * Daily facility: the chosen day, a 7-day forecast and month totals.
     *
     * @return array<string, mixed>
     */
    public function dailyOverview(Facility $facility, CarbonInterface $date): array
    {
        $candidates = $this->candidates($facility);
        $monthStart = $date->copy()->startOfMonth();
        $monthEnd = $date->copy()->endOfMonth();
        $from = $monthStart->min($date);
        $to = $monthEnd->max($date->copy()->addDays(6));

        $leave = $this->leaveBetween($from, $to);
        $holidays = $this->holidaysBetween($from, $to);
        $groups = $this->groups($facility);
        $day = fn (CarbonInterface $d) => $this->day($facility, $d, $candidates, $leave, $holidays, $groups);

        $forecast = collect(CarbonPeriod::create($date, $date->copy()->addDays(6)))->map(fn ($d) => $this->slim($day($d)))->all();

        $units = 0;
        $unitsToDate = 0;
        foreach (CarbonPeriod::create($monthStart, $monthEnd) as $d) {
            $n = $day($d)['units'];
            $units += $n;
            $unitsToDate += $d->lte($date) ? $n : 0;
        }
        $cost = fn (int $n) => $facility->unit_cost !== null ? round($n * $facility->unit_cost, 2) : null;

        return [
            'day' => $day($date),
            'forecast' => $forecast,
            'history' => $this->history($facility, $date),
            'month' => [
                'label' => $monthStart->format('F Y'),
                'units_to_date' => $unitsToDate,
                'units_projected' => $units,
                'cost_to_date' => $cost($unitsToDate),
                'cost_projected' => $cost($units),
            ],
        ];
    }

    /**
     * Month-by-month totals for a daily facility (newest first), each with a per-employee breakdown.
     * Only approved leave reduces the count; the current month is a projection to month end.
     *
     * @return list<array<string, mixed>>
     */
    public function history(Facility $facility, CarbonInterface $anchor, int $months = 12): array
    {
        $first = $anchor->copy()->startOfMonth()->subMonths($months - 1);
        $last = $anchor->copy()->endOfMonth();

        $candidates = $this->candidates($facility);
        $leave = $this->leaveBetween($first, $last)->where('status', 'approved')->values();
        $holidays = $this->holidaysBetween($first, $last);
        $groups = $this->groups($facility);
        $names = $candidates->pluck('name', 'id');

        $rows = [];
        for ($m = $anchor->copy()->startOfMonth(); $m->gte($first); $m = $m->copy()->subMonth()) {
            $meals = [];
            $away = [];
            $units = 0;

            foreach (CarbonPeriod::create($m->copy()->startOfMonth(), $m->copy()->endOfMonth()) as $d) {
                $day = $this->day($facility, $d, $candidates, $leave, $holidays, $groups);
                $units += $day['units'];
                foreach ($day['people'] as $p) {
                    $meals[$p['id']] = ($meals[$p['id']] ?? 0) + 1;
                }
                foreach ($day['on_leave'] as $p) {
                    $away[$p['id']] = ($away[$p['id']] ?? 0) + 1;
                }
            }

            // Where several people share a unit, an individual's cost is their share of it.
            $perMeal = $facility->unit_cost !== null ? $facility->unit_cost / $facility->group_size : null;
            $people = collect(array_keys($meals + $away))
                ->map(fn ($id) => [
                    'id' => $id,
                    'name' => $names[$id],
                    'meals' => $meals[$id] ?? 0,
                    'leave_days' => $away[$id] ?? 0,
                    'cost' => $perMeal !== null ? round(($meals[$id] ?? 0) * $perMeal, 2) : null,
                ])
                ->sortBy('name')->values()->all();

            $rows[] = [
                'month' => $m->format('Y-m'),
                'label' => $m->format('F Y'),
                'in_progress' => $m->isSameMonth(today()),
                'units' => $units,
                'cost' => $facility->unit_cost !== null ? round($units * $facility->unit_cost, 2) : null,
                'people' => $people,
            ];
        }

        return $rows;
    }

    /**
     * Monthly facility: units for the month, who is excluded by leave, and the seat groups.
     *
     * @return array<string, mixed>
     */
    public function monthlyOverview(Facility $facility, CarbonInterface $month): array
    {
        $start = $month->copy()->startOfMonth();
        $end = $month->copy()->endOfMonth();

        $enrolled = $this->candidates($facility)->filter(fn (User $u) => ! $u->joining_date || $u->joining_date->lte($end))->values();
        $away = collect();

        if ($facility->leave_reduces) {
            $workingDates = $this->leaves->workingDates($start, $end);
            $approved = $this->leaveBetween($start, $end)->where('status', 'approved')->groupBy('user_id');

            $away = $enrolled->filter(function (User $u) use ($approved, $workingDates) {
                if ($workingDates === [] || ! $approved->has($u->id)) {
                    return false;
                }
                $covered = $approved[$u->id]->flatMap(fn ($l) => $this->leaves->workingDates($l->start_date, $l->end_date))->unique();

                return collect($workingDates)->every(fn ($d) => $covered->contains($d));
            })->values();
        }

        $using = $enrolled->reject(fn (User $u) => $away->contains('id', $u->id))->values();
        $board = $this->board($facility, $enrolled, $away->pluck('id'));

        $units = collect($board['groups'])->filter(fn ($g) => collect($g['members'])->contains('away', false))->count();

        return [
            'label' => $start->format('F Y'),
            'month' => $start->format('Y-m'),
            'enrolled' => $enrolled->count(),
            'using' => $using->count(),
            'away_all_month' => $away->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name])->all(),
            'units' => $units,
            'cost' => $facility->unit_cost !== null ? round($units * $facility->unit_cost, 2) : null,
            'groups' => $board['groups'],
        ];
    }

    /** Locked groups of a facility; ignored when units aren't shared. @return Collection<int, FacilityGroup> */
    public function groups(Facility $facility): Collection
    {
        return $facility->group_size > 1 ? $facility->groups()->with('users:id,name')->orderBy('id')->get() : collect();
    }

    /**
     * Units needed for these (enrolled, working) people: each locked group with at least one of them is one unit,
     * everyone else is packed into the remaining units of `group_size`.
     *
     * @param  Collection<int, User>  $people
     * @param  Collection<int, FacilityGroup>  $groups
     */
    public function countUnits(Facility $facility, Collection $people, Collection $groups): int
    {
        $ids = $people->pluck('id');
        $locked = 0;
        $inLocked = collect();

        foreach ($groups as $group) {
            $memberIds = $group->users->pluck('id');
            $inLocked = $inLocked->merge($memberIds);
            $locked += $memberIds->intersect($ids)->isNotEmpty() ? 1 : 0;
        }

        return $locked + (int) ceil($ids->diff($inLocked)->count() / $facility->group_size);
    }

    /**
     * The pairing board: locked groups first, then the unpaired people auto-packed into suggested groups.
     *
     * @param  Collection<int, User>|null  $people  enrolled people (defaults to everyone currently enrolled)
     * @param  Collection<int, int>|null  $awayIds  people to flag as away (not counted)
     * @return array{groups: list<array<string, mixed>>, units: int, sizes: list<int>}
     */
    public function board(Facility $facility, ?Collection $people = null, ?Collection $awayIds = null): array
    {
        $people ??= $this->candidates($facility);
        $awayIds ??= collect();
        $byId = $people->keyBy('id');
        $member = fn (User $u) => ['id' => $u->id, 'name' => $u->name, 'away' => $awayIds->contains($u->id)];

        $entries = [];
        $taken = collect();

        foreach ($this->groups($facility) as $group) {
            $members = $group->users->filter(fn (User $u) => $byId->has($u->id))->values();
            if ($members->isEmpty()) {
                continue;
            }
            $taken = $taken->merge($members->pluck('id'));
            $entries[] = ['id' => $group->id, 'auto' => false, 'color' => $group->color, 'members' => $members->map($member)->all()];
        }

        $free = $people->reject(fn (User $u) => $taken->contains($u->id) || $awayIds->contains($u->id))->values();
        foreach ($free->chunk($facility->group_size) as $chunk) {
            $entries[] = ['id' => null, 'auto' => true, 'color' => null, 'members' => $chunk->values()->map($member)->all()];
        }

        return [
            'groups' => $entries,
            'units' => count($entries),
            'sizes' => array_map(fn ($e) => count($e['members']), $entries),
        ];
    }

    /** Quick headline number for tab badges. */
    public function headline(Facility $facility): int
    {
        return $facility->isDaily()
            ? $this->dailyOverview($facility, today())['day']['units']
            : $this->monthlyOverview($facility, today())['units'];
    }

    /** @param array<string, mixed> $day @return array<string, mixed> */
    private function slim(array $day): array
    {
        return collect($day)->only(['date', 'weekday', 'off_reason', 'units', 'min_units', 'enrolled'])->all();
    }
}
