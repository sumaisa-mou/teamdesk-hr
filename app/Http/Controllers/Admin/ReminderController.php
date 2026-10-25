<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Reminder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ReminderController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'date' => ['required', 'date'],
            'title' => ['required', 'string', 'max:150'],
            'kind' => ['required', 'in:general,payslip'],
            'recurrence' => ['required', 'in:none,monthly'],
        ]);

        Reminder::create([...$data, 'created_by' => $request->user()->id]);

        return back()->with('success', 'Reminder added.');
    }

    public function toggle(Reminder $reminder): RedirectResponse
    {
        abort_unless($reminder->kind === 'general' && $reminder->recurrence === 'none', 422);

        $reminder->update(['is_done' => ! $reminder->is_done]);

        return back();
    }

    public function destroy(Reminder $reminder): RedirectResponse
    {
        $reminder->delete();

        return back()->with('success', 'Reminder deleted.');
    }
}
