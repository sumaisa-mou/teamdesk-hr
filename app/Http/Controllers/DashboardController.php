<?php

namespace App\Http\Controllers;

use App\Models\Announcement;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\Setting;
use App\Services\AttendanceService;
use App\Services\LeaveService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, AttendanceService $attendance, LeaveService $leaves): Response
    {
        $user = $request->user();
        $today = today();

        $month = preg_match('/^\d{4}-\d{2}$/', (string) $request->query('month'))
            ? Carbon::createFromFormat('Y-m-d', $request->query('month').'-01')->startOfMonth()
            : $today->copy()->startOfMonth();

        $entries = $user->attendances()->whereDate('date', $today)->orderBy('check_in')->get();
        $todaySummary = $attendance->summarize($user, $today->toDateString(), $entries);
        $monthSummaries = $attendance->summariesBetween($user, $today->copy()->startOfMonth(), $today);

        return Inertia::render('dashboard', [
            'announcements' => Announcement::latest()->limit(2)->get(['id', 'title', 'body', 'created_at']),
            'calendar' => [
                'month' => $month->format('Y-m'),
                'weekend_days' => Setting::weekendDays(),
                'holidays' => Holiday::whereBetween('date', [$month->toDateString(), $month->copy()->endOfMonth()->toDateString()])
                    ->get(['date', 'name'])->map(fn ($h) => ['date' => $h->date->toDateString(), 'name' => $h->name]),
                'leaves' => $user->leaveRequests()->with('type:id,name')
                    ->whereDate('start_date', '<=', $month->copy()->endOfMonth())
                    ->whereDate('end_date', '>=', $month)
                    ->get()
                    ->map(fn (LeaveRequest $l) => [
                        'start' => $l->start_date->toDateString(),
                        'end' => $l->end_date->toDateString(),
                        'type' => $l->type->name,
                        'status' => $l->status,
                    ]),
            ],
            'leaveTypes' => $leaves->balances($user, $today->year),
            'outToday' => LeaveRequest::with(['user:id,name,designation', 'type:id,name'])
                ->where('status', 'approved')
                ->whereDate('start_date', '<=', $today)
                ->whereDate('end_date', '>=', $today)
                ->get()
                ->map(fn (LeaveRequest $l) => [
                    'id' => $l->id,
                    'name' => $l->user->name,
                    'designation' => $l->user->designation,
                    'type' => $l->type->name,
                    'until' => $l->end_date->toDateString(),
                ]),
            'today' => [
                ...$todaySummary,
                'shift_start' => substr($user->shift_start, 0, 5),
                'shift_end' => substr($user->shift_end, 0, 5),
                'grace_minutes' => config('hr.late_grace_minutes'),
                'checked_in' => $entries->contains(fn ($e) => $e->check_in !== null),
                'is_open' => $entries->contains(fn ($e) => $e->check_in !== null && $e->check_out === null),
                'is_off_day' => $attendance->isWeekend($today) || Holiday::whereDate('date', $today)->exists(),
            ],
            'monthStats' => [
                'present' => $monthSummaries->count(),
                'late' => $monthSummaries->where('is_late', true)->count(),
                'early_out' => $monthSummaries->where('is_early_out', true)->count(),
            ],
            'pendingApprovals' => $user->isAdmin() ? LeaveRequest::where('status', 'pending')->count() : null,
        ]);
    }
}
