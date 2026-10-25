<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\LeaveType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class LeaveTypeController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/leave-types', [
            'types' => LeaveType::withCount('requests')->orderBy('id')->get()->map(fn (LeaveType $t) => [
                ...$t->only([
                    'id', 'name', 'days_per_year', 'is_paid', 'description', 'period_cap_days', 'period_cap_unit',
                    'cap_exception_allowed', 'medical_after_days', 'overflow_unpaid', 'requires_clearance', 'is_active', 'requests_count',
                    'prorate_on_joining', 'proration_rounding',
                ]),
                'rules' => $t->ruleSummary(),
            ]),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        LeaveType::create($this->validated($request));

        return back()->with('success', 'Leave type added.');
    }

    public function update(Request $request, LeaveType $leaveType): RedirectResponse
    {
        $leaveType->update($this->validated($request, $leaveType));

        return back()->with('success', 'Leave type updated.');
    }

    public function destroy(LeaveType $leaveType): RedirectResponse
    {
        if ($leaveType->requests()->exists()) {
            return back()->with('error', 'This type has leave requests, so it can only be deactivated.');
        }

        $leaveType->delete();

        return back()->with('success', 'Leave type deleted.');
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?LeaveType $type = null): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('leave_types', 'name')->ignore($type?->id)],
            'days_per_year' => ['nullable', 'integer', 'min:0', 'max:366'],
            'is_paid' => ['required', 'boolean'],
            'description' => ['nullable', 'string', 'max:500'],
            'period_cap_days' => ['nullable', 'integer', 'min:1', 'max:366', 'required_with:period_cap_unit'],
            'period_cap_unit' => ['nullable', Rule::in(array_keys(LeaveType::PERIODS)), 'required_with:period_cap_days'],
            'cap_exception_allowed' => ['required', 'boolean'],
            'medical_after_days' => ['nullable', 'integer', 'min:1', 'max:366'],
            'overflow_unpaid' => ['required', 'boolean'],
            'requires_clearance' => ['required', 'boolean'],
            'is_active' => ['required', 'boolean'],
            'prorate_on_joining' => ['sometimes', 'boolean'],
            'proration_rounding' => ['sometimes', Rule::in(['nearest', 'up', 'down'])],
        ]);

        if (empty($data['period_cap_days'])) {
            $data['period_cap_days'] = $data['period_cap_unit'] = null;
            $data['cap_exception_allowed'] = false;
        }

        return $data;
    }
}
