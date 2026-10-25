<?php

namespace App\Http\Controllers;

use App\Models\Attendance;
use App\Models\User;
use App\Services\AttendanceService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class AttendanceController extends Controller
{
    public function index(Request $request, AttendanceService $service): Response
    {
        $user = $request->user();
        if ($user->isAdmin() && $request->filled('user')) {
            $user = User::findOrFail($request->query('user'));
        }

        $month = preg_match('/^\d{4}-\d{2}$/', (string) $request->query('month'))
            ? Carbon::createFromFormat('Y-m-d', $request->query('month').'-01')->startOfMonth()
            : now()->startOfMonth();

        $entries = $user->attendances()
            ->whereBetween('date', [$month->toDateString(), $month->copy()->endOfMonth()->toDateString()])
            ->orderBy('check_in')
            ->get()
            ->groupBy(fn (Attendance $a) => $a->date->toDateString());

        $days = $entries->map(fn ($group, $date) => [
            ...$service->summarize($user, $date, $group),
            'entries' => $group->map(fn (Attendance $a) => [
                'id' => $a->id,
                'check_in' => $a->check_in?->format('H:i'),
                'check_out' => $a->check_out?->format('H:i'),
                'source' => $a->source,
                'note' => $a->note,
            ])->values(),
        ])->sortKeysDesc()->values();

        return Inertia::render('attendance', [
            'employee' => $user->only(['id', 'name']),
            'month' => $month->format('Y-m'),
            'days' => $days,
            'stats' => [
                'present' => $days->count(),
                'late' => $days->where('is_late', true)->count(),
                'early_out' => $days->where('is_early_out', true)->count(),
            ],
        ]);
    }

    public function checkIn(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user->attendances()->whereDate('date', today())->whereNotNull('check_in')->whereNull('check_out')->exists()) {
            return back()->with('error', 'You are already checked in.');
        }

        $user->attendances()->create(['date' => today(), 'check_in' => now(), 'source' => 'manual']);

        return back()->with('success', 'Checked in at '.now()->format('H:i').'.');
    }

    public function checkOut(Request $request): RedirectResponse
    {
        $user = $request->user();

        $open = $user->attendances()->whereDate('date', today())
            ->whereNotNull('check_in')->whereNull('check_out')->latest('check_in')->first();

        $open
            ? $open->update(['check_out' => now()])
            : $user->attendances()->create(['date' => today(), 'check_out' => now(), 'source' => 'manual']);

        return back()->with('success', 'Checked out at '.now()->format('H:i').'.');
    }
}
