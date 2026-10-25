<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\LeaveRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class LeaveApprovalController extends Controller
{
    public function index(): Response
    {
        $map = fn (LeaveRequest $l) => [
            'id' => $l->id,
            'employee' => $l->user->name,
            'type' => $l->type->name,
            'start_date' => $l->start_date->toDateString(),
            'end_date' => $l->end_date->toDateString(),
            'days' => $l->days,
            'unpaid_days' => $l->unpaid_days,
            'exceeds_cap' => $l->exceeds_cap,
            'lead_cleared' => $l->lead_cleared,
            'has_document' => $l->document_path !== null,
            'reason' => $l->reason,
            'status' => $l->status,
            'review_note' => $l->review_note,
        ];

        return Inertia::render('admin/leave-requests', [
            'pending' => LeaveRequest::with(['user:id,name', 'type:id,name'])->where('status', 'pending')->orderBy('start_date')->get()->map($map),
            'recent' => LeaveRequest::with(['user:id,name', 'type:id,name'])->where('status', '!=', 'pending')->latest('reviewed_at')->limit(30)->get()->map($map),
        ]);
    }

    public function update(Request $request, LeaveRequest $leave): RedirectResponse
    {
        $data = $request->validate([
            'status' => ['required', 'in:approved,rejected'],
            'review_note' => ['nullable', 'string', 'max:255'],
        ]);

        abort_unless($leave->status === 'pending', 409, 'This request was already reviewed.');

        $leave->update([...$data, 'reviewed_by' => $request->user()->id, 'reviewed_at' => now()]);

        return back()->with('success', 'Leave request '.$data['status'].'.');
    }
}
