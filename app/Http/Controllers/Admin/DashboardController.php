<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\AdminCalendarService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, AdminCalendarService $calendar): Response
    {
        $month = preg_match('/^\d{4}-\d{2}$/', (string) $request->query('month'))
            ? Carbon::createFromFormat('Y-m-d', $request->query('month').'-01')->startOfMonth()
            : today()->startOfMonth();

        return Inertia::render('admin/dashboard', [
            // Closures are skipped on partial reloads, so changing month only recomputes the calendar.
            'calendar' => fn () => $calendar->month($month),
            'pulse' => fn () => $calendar->pulse(),
            'upcoming' => fn () => $calendar->upcoming(),
        ]);
    }
}
