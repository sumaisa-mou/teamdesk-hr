<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\Facility;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\Payslip;
use App\Models\Reminder;
use App\Models\User;
use Carbon\CarbonInterface;
use Carbon\CarbonPeriod;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/** Everything the admin dashboard calendar shows for a month: leave, lunch counts, holidays, reminders and people events. */
class AdminCalendarService
{
    public function __construct(private AttendanceService $attendance, private FacilityService $facilities) {}

    /**
     * @return array{month: string, label: string, days: list<array<string, mixed>>}
     */
    public function month(CarbonInterface $month, bool $withLunch = true): array
    {
        $start = $month->copy()->startOfMonth();
        $end = $month->copy()->endOfMonth();

        $holidays = Holiday::whereBetween('date', [$start->toDateString(), $end->toDateString()])->get()->keyBy(fn ($h) => $h->date->toDateString());

        $leave = LeaveRequest::with(['user:id,name', 'type:id,name'])
            ->whereIn('status', ['approved', 'pending'])
            ->whereDate('start_date', '<=', $end)->whereDate('end_date', '>=', $start)
            ->get();

        $lunch = $withLunch ? $this->lunchByDay($start, $end, $leave, $holidays) : [];
        $reminders = $this->remindersFor($start, $end);
        $events = $this->peopleEvents($start, $end);

        $days = [];
        foreach (CarbonPeriod::create($start, $end) as $d) {
            $key = $d->toDateString();
            $days[] = [
                'date' => $key,
                'weekend' => $this->attendance->isWeekend($d),
                'holiday' => $holidays->has($key) ? ['id' => $holidays[$key]->id, 'name' => $holidays[$key]->name] : null,
                'leaves' => $leave->filter(fn (LeaveRequest $l) => $d->between($l->start_date, $l->end_date))
                    ->sortBy(fn ($l) => [$l->status === 'approved' ? 0 : 1, $l->user->name])
                    ->map(fn (LeaveRequest $l) => ['id' => $l->id, 'user_id' => $l->user_id, 'name' => $l->user->name, 'type' => $l->type->name, 'status' => $l->status])
                    ->values()->all(),
                'lunch' => $lunch[$key] ?? [],
                'reminders' => $reminders[$key] ?? [],
                'events' => $events[$key] ?? [],
            ];
        }

        return ['month' => $start->format('Y-m'), 'label' => $start->format('F Y'), 'days' => $days];
    }

    /** @return array<string, list<array<string, mixed>>> */
    private function lunchByDay(CarbonInterface $start, CarbonInterface $end, Collection $leave, Collection $holidays): array
    {
        $out = [];

        foreach (Facility::where('is_active', true)->where('kind', 'daily')->orderBy('id')->get() as $facility) {
            $candidates = $this->facilities->candidates($facility);
            $groups = $this->facilities->groups($facility);

            foreach (CarbonPeriod::create($start, $end) as $d) {
                $day = $this->facilities->day($facility, $d, $candidates, $leave, $holidays, $groups);
                $out[$d->toDateString()][] = [
                    'id' => $facility->id,
                    'name' => $facility->name,
                    'color' => $facility->color,
                    'units' => $day['units'],
                    'enrolled' => $day['enrolled'],
                    'on_leave' => count($day['on_leave']),
                    'off_reason' => $day['off_reason'],
                    'cost' => $day['cost'],
                ];
            }
        }

        return $out;
    }

    /** One-off reminders in the month plus monthly repeaters, placed on their day (clamped to short months). @return array<string, list<array<string, mixed>>> */
    private function remindersFor(CarbonInterface $start, CarbonInterface $end): array
    {
        $out = [];
        $payslipDone = [];

        $rows = Reminder::where(fn ($q) => $q
            ->whereBetween('date', [$start->toDateString(), $end->toDateString()])
            ->orWhere(fn ($q) => $q->where('recurrence', 'monthly')->whereDate('date', '<=', $end)))
            ->orderBy('id')->get();

        foreach ($rows as $r) {
            $recurring = $r->recurrence === 'monthly';
            $day = $recurring ? $start->copy()->day(min($r->date->day, $start->daysInMonth)) : $r->date->copy();
            if ($day->lt($r->date)) {
                continue;
            }

            $payslipMonth = $r->kind === 'payslip' ? $day->copy()->startOfMonth()->subMonthNoOverflow()->format('Y-m') : null;
            $done = $r->kind === 'payslip'
                ? ($payslipDone[$payslipMonth] ??= $this->payslipsPublished($payslipMonth))
                : (! $recurring && $r->is_done);

            $out[$day->toDateString()][] = [
                'id' => $r->id,
                'title' => $r->title,
                'kind' => $r->kind,
                'recurring' => $recurring,
                'done' => $done,
                'toggleable' => $r->kind === 'general' && ! $recurring,
                'link' => $payslipMonth ? "/admin/payslips?month={$payslipMonth}" : null,
                'payslip_month' => $payslipMonth,
            ];
        }

        return $out;
    }

    /** Whether every active employee with a salary structure has a published payslip for the month. */
    public function payslipsPublished(string $month): bool
    {
        [$eligible, $published] = $this->payslipProgress($month);

        return $eligible > 0 && $published >= $eligible;
    }

    /** @return array{0: int, 1: int} eligible employees, published payslips */
    public function payslipProgress(string $month): array
    {
        $date = Carbon::createFromFormat('Y-m-d', $month.'-01')->startOfMonth();
        $eligible = User::where('is_active', true)->get()->filter(fn (User $u) => $u->salaryStructureOn($date->copy()->endOfMonth()))->pluck('id');
        $published = Payslip::whereDate('month', $date)->whereIn('user_id', $eligible)->count();

        return [$eligible->count(), $published];
    }

    /** Birthdays and work anniversaries. @return array<string, list<array<string, mixed>>> */
    private function peopleEvents(CarbonInterface $start, CarbonInterface $end): array
    {
        $out = [];

        foreach (User::where('is_active', true)->get(['id', 'name', 'date_of_birth', 'joining_date']) as $u) {
            if ($u->date_of_birth && $u->date_of_birth->month === $start->month) {
                $out[$start->copy()->day(min($u->date_of_birth->day, $start->daysInMonth))->toDateString()][] = ['type' => 'birthday', 'name' => $u->name];
            }
            if ($u->joining_date && $u->joining_date->month === $start->month && $u->joining_date->year < $start->year) {
                $out[$start->copy()->day(min($u->joining_date->day, $start->daysInMonth))->toDateString()][] = [
                    'type' => 'anniversary', 'name' => $u->name, 'years' => $start->year - $u->joining_date->year,
                ];
            }
        }

        return $out;
    }

    /**
     * Headline numbers and to-do items for today.
     *
     * @return array<string, mixed>
     */
    public function pulse(): array
    {
        $today = today();
        $users = User::where('is_active', true)->get();

        $entries = Attendance::whereDate('date', $today)->get()->groupBy('user_id');
        $onLeave = LeaveRequest::with('user:id,name')->where('status', 'approved')
            ->whereDate('start_date', '<=', $today)->whereDate('end_date', '>=', $today)->get()->unique('user_id');
        $off = $this->attendance->isWeekend($today) || Holiday::whereDate('date', $today)->exists();

        $late = [];
        foreach ($users as $u) {
            if ($entries->has($u->id)) {
                $s = $this->attendance->summarize($u, $today->toDateString(), $entries[$u->id]);
                if ($s['is_late']) {
                    $late[] = ['id' => $u->id, 'name' => $u->name, 'minutes' => $s['late_minutes'], 'check_in' => $s['check_in']];
                }
            }
        }

        $present = $entries->count();
        $leaveIds = $onLeave->pluck('user_id');
        $absent = $off ? 0 : $users->reject(fn ($u) => $entries->has($u->id) || $leaveIds->contains($u->id))->count();

        $lastMonth = $today->copy()->startOfMonth()->subMonthNoOverflow()->format('Y-m');
        [$eligible, $published] = $this->payslipProgress($lastMonth);

        $lunch = Facility::where('is_active', true)->where('kind', 'daily')->get()->map(fn (Facility $f) => [
            'name' => $f->name, 'color' => $f->color, 'units' => $this->facilities->headline($f),
        ]);

        return [
            'today' => $today->toDateString(),
            'off_day' => $off,
            'employees' => $users->count(),
            'present' => $present,
            'late' => $late,
            'on_leave' => $onLeave->map(fn ($l) => $l->user->name)->values()->all(),
            'absent' => $absent,
            'pending_leave' => LeaveRequest::where('status', 'pending')->count(),
            'lunch' => $lunch,
            'payslips' => ['month' => $lastMonth, 'eligible' => $eligible, 'published' => $published],
            'next_holiday' => Holiday::whereDate('date', '>', $today)->orderBy('date')->first()?->only(['date', 'name']),
            'attention' => [
                'pending_leave' => LeaveRequest::with(['user:id,name', 'type:id,name'])->where('status', 'pending')->orderBy('start_date')->limit(5)->get()
                    ->map(fn ($l) => ['id' => $l->id, 'name' => $l->user->name, 'type' => $l->type->name, 'start' => $l->start_date->toDateString(), 'end' => $l->end_date->toDateString(), 'days' => $l->days])->all(),
                'no_salary' => $users->filter(fn (User $u) => ! $u->salaryStructureOn($today))->map(fn ($u) => ['id' => $u->id, 'name' => $u->name])->values()->all(),
                'overdue_reminders' => Reminder::where('recurrence', 'none')->where('is_done', false)->where('kind', 'general')->whereDate('date', '<', $today)->count(),
            ],
        ];
    }

    /** The next two weeks of holidays, reminders and people events. @return list<array<string, mixed>> */
    public function upcoming(int $days = 14): array
    {
        $from = today();
        $to = $from->copy()->addDays($days);
        $months = collect([$from->copy()->startOfMonth(), $to->copy()->startOfMonth()])->unique(fn ($m) => $m->format('Y-m'));

        return $months->flatMap(fn ($m) => $this->month($m, false)['days'])
            ->filter(fn ($d) => $d['date'] >= $from->toDateString() && $d['date'] <= $to->toDateString())
            ->flatMap(fn ($d) => collect()
                ->when($d['holiday'], fn ($c) => $c->push(['date' => $d['date'], 'type' => 'holiday', 'label' => $d['holiday']['name']]))
                ->merge(collect($d['reminders'])->map(fn ($r) => ['date' => $d['date'], 'type' => 'reminder', 'label' => $r['title'], 'done' => $r['done'], 'link' => $r['link']]))
                ->merge(collect($d['events'])->map(fn ($e) => ['date' => $d['date'], 'type' => $e['type'], 'label' => $e['type'] === 'birthday' ? "{$e['name']}'s birthday" : "{$e['name']} · {$e['years']} yr at the company"])))
            ->values()->all();
    }
}
