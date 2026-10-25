<?php

namespace App\Http\Controllers;

use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Services\LeaveService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LeaveController extends Controller
{
    public function index(Request $request, LeaveService $leaves): Response
    {
        $user = $request->user();
        $year = (int) $request->query('year', now()->year);

        return Inertia::render('leaves/index', [
            'year' => $year,
            'balances' => $leaves->balances($user, $year),
            'history' => $user->leaveRequests()->with('type:id,name')
                ->whereYear('start_date', $year)
                ->orderByDesc('start_date')
                ->get()
                ->map(fn (LeaveRequest $l) => [
                    'id' => $l->id,
                    'type' => $l->type->name,
                    'start_date' => $l->start_date->toDateString(),
                    'end_date' => $l->end_date->toDateString(),
                    'days' => $l->days,
                    'unpaid_days' => $l->unpaid_days,
                    'has_document' => $l->document_path !== null,
                    'reason' => $l->reason,
                    'status' => $l->status,
                    'review_note' => $l->review_note,
                ]),
        ]);
    }

    public function store(Request $request, LeaveService $leaves): RedirectResponse
    {
        $data = $request->validate([
            'leave_type_id' => ['required', Rule::exists('leave_types', 'id')->where('is_active', true)],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'reason' => ['nullable', 'string', 'max:1000'],
            'lead_cleared' => ['nullable', 'boolean'],
            'document' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ]);
        $stay = $request->input('redirect') === 'back';

        $user = $request->user();
        $start = Carbon::parse($data['start_date']);
        $end = Carbon::parse($data['end_date']);
        $type = LeaveType::findOrFail($data['leave_type_id']);

        if ($start->year !== $end->year) {
            throw ValidationException::withMessages(['end_date' => 'Leave cannot span two calendar years; submit separate requests.']);
        }

        $dates = $leaves->workingDates($start, $end);
        $days = count($dates);
        if ($days === 0) {
            throw ValidationException::withMessages(['start_date' => 'The selected dates are all weekends or holidays.']);
        }

        $overlap = $user->leaveRequests()->whereIn('status', ['pending', 'approved'])
            ->whereDate('start_date', '<=', $end)->whereDate('end_date', '>=', $start)->exists();
        if ($overlap) {
            throw ValidationException::withMessages(['start_date' => 'You already have a leave request in this period.']);
        }

        if ($type->requires_clearance && ! $request->boolean('lead_cleared')) {
            throw ValidationException::withMessages(['lead_cleared' => 'Get clearance from your Team Lead / Reporting Manager first, then tick this box.']);
        }

        if ($type->medical_after_days && $days >= $type->medical_after_days && ! $request->hasFile('document')) {
            throw ValidationException::withMessages(['document' => "A medical document is required for {$type->medical_after_days} or more days of {$type->name}."]);
        }

        $exceedsCap = $leaves->exceedsCap($user, $type, $dates);
        if ($exceedsCap && ! $type->cap_exception_allowed) {
            throw ValidationException::withMessages(['leave_type_id' => "{$type->name} is limited to {$type->period_cap_days} days per ".LeaveType::PERIODS[$type->period_cap_unit].'.']);
        }

        $unpaid = 0;
        $left = $leaves->remaining($user, $type, $start->year);
        if ($left !== null && $days > $left) {
            if (! $type->overflow_unpaid) {
                throw ValidationException::withMessages(['leave_type_id' => 'Only '.max(0, $left)." day(s) of {$type->name} left; you asked for {$days}."]);
            }
            $unpaid = $days - max(0, $left);
        }

        $file = $request->file('document');

        $user->leaveRequests()->create([
            'leave_type_id' => $type->id,
            'start_date' => $data['start_date'],
            'end_date' => $data['end_date'],
            'reason' => $data['reason'] ?? null,
            'days' => $days,
            'unpaid_days' => $unpaid,
            'exceeds_cap' => $exceedsCap,
            'lead_cleared' => $request->boolean('lead_cleared'),
            'document_path' => $file?->store('leave-documents'),
            'document_name' => $file?->getClientOriginalName(),
        ]);

        $response = $stay ? back() : to_route('leaves.index');

        return $response->with('success', 'Leave request submitted.'.($unpaid ? " {$unpaid} day(s) will be processed as unpaid." : ''));
    }

    public function document(Request $request, LeaveRequest $leave): StreamedResponse
    {
        abort_unless($request->user()->isAdmin() || $leave->user_id === $request->user()->id, 403);
        abort_unless($leave->document_path, 404);

        return Storage::download($leave->document_path, $leave->document_name);
    }

    public function destroy(Request $request, LeaveRequest $leave): RedirectResponse
    {
        abort_unless($leave->user_id === $request->user()->id && $leave->status === 'pending', 403);

        $leave->delete();

        return back()->with('success', 'Leave request cancelled.');
    }
}
