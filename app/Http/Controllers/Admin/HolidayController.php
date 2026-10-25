<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Holiday;
use App\Models\Setting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class HolidayController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/holidays', [
            'weekend_days' => Setting::weekendDays(),
            'holidays' => Holiday::orderBy('date')->whereYear('date', '>=', now()->year - 1)->get()
                ->map(fn ($h) => ['id' => $h->id, 'date' => $h->date->toDateString(), 'name' => $h->name]),
        ]);
    }

    public function updateWeekend(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'days' => ['present', 'array', 'max:6'],
            'days.*' => ['integer', 'between:1,7', 'distinct'],
        ]);

        Setting::setWeekendDays($data['days']);

        return back()->with('success', 'Weekly off days updated.');
    }

    public function store(Request $request): RedirectResponse
    {
        Holiday::create($request->validate([
            'date' => ['required', 'date', 'unique:holidays,date'],
            'name' => ['required', 'string', 'max:100'],
        ]));

        return back()->with('success', 'Holiday added.');
    }

    public function destroy(Holiday $holiday): RedirectResponse
    {
        $holiday->delete();

        return back()->with('success', 'Holiday removed.');
    }
}
