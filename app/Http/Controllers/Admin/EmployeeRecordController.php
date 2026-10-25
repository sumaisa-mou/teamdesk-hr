<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Asset;
use App\Models\Attendance;
use App\Models\LeaveRequest;
use App\Models\Payslip;
use App\Models\User;
use App\Services\LeaveService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

/** Admin-maintained records hanging off an employee: salary, increments, promotions, assets, manual attendance. */
class EmployeeRecordController extends Controller
{
    public function salary(Request $request, User $employee): RedirectResponse
    {
        $data = $request->validate([
            'effective_from' => ['required', 'date'],
            'basic' => ['required', 'numeric', 'min:0'],
            'house_rent' => ['required', 'numeric', 'min:0'],
            'medical' => ['required', 'numeric', 'min:0'],
            'transport' => ['required', 'numeric', 'min:0'],
            'other_allowance' => ['required', 'numeric', 'min:0'],
            'tax' => ['nullable', 'numeric', 'min:0'], // legacy fixed tax, ignored once tax rules exist
            'other_deduction' => ['required', 'numeric', 'min:0'],
        ]);

        $employee->salaryStructures()->create([...$data, 'tax' => $data['tax'] ?? 0]);

        return back()->with('success', 'Salary structure saved.');
    }

    /** Documents and figures that move this employee's yearly tax; payslips recalculate from the next month. */
    public function taxProfile(Request $request, User $employee): RedirectResponse
    {
        $data = $request->validate([
            'fiscal_year' => ['required', 'integer', 'between:2000,2100'],
            'bonus' => ['required', 'numeric', 'min:0'],
            'actual_investment' => ['required', 'numeric', 'min:0'],
            'rebate_basis' => ['required', 'in:documented,assumed'],
            'savings_certificate' => ['required', 'numeric', 'min:0'],
            'advance_tax_paid' => ['required', 'numeric', 'min:0'],
            'tax_deducted_opening' => ['required', 'numeric', 'min:0'],
            'monthly_tax_override' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:255'],
        ]);

        $employee->taxProfiles()->updateOrCreate(['fiscal_year' => $data['fiscal_year']], $data);

        return back()->with('success', 'Tax details saved.');
    }

    /** Set the tax for one payslip month by hand; later months recalculate around it. */
    public function taxOverride(Request $request, User $employee): RedirectResponse
    {
        $data = $request->validate([
            'month' => ['required', 'date_format:Y-m'],
            'amount' => ['required', 'numeric', 'min:0'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $employee->taxOverrides()->updateOrCreate(
            ['month' => $data['month'].'-01'],
            ['amount' => $data['amount'], 'note' => $data['note'] ?? null, 'set_by' => $request->user()->id],
        );

        $published = $employee->payslips()->whereDate('month', $data['month'].'-01')->exists();

        return back()->with('success', 'Manual tax saved for '.$data['month'].'.'.($published ? ' That month\'s payslip is already published; regenerate it to apply.' : ''));
    }

    public function clearTaxOverride(User $employee, string $month): RedirectResponse
    {
        abort_unless(preg_match('/^\d{4}-\d{2}$/', $month), 404);

        $employee->taxOverrides()->whereDate('month', $month.'-01')->delete();

        return back()->with('success', 'Back to the calculated tax for '.$month.'.');
    }

    /**
     * Enter salary that was already paid before this system (e.g. someone who joined in August and was paid twice).
     * Each row becomes a published payslip without attendance, and its tax counts as already deducted.
     */
    public function pastPayslips(Request $request, User $employee): RedirectResponse
    {
        $data = $request->validate([
            'rows' => ['required', 'array', 'min:1', 'max:36'],
            'rows.*.month' => ['required', 'date_format:Y-m', 'before:'.today()->startOfMonth()->toDateString()],
            'rows.*.gross' => ['required', 'numeric', 'min:0'],
            'rows.*.tax' => ['required', 'numeric', 'min:0'],
            'rows.*.other_deduction' => ['required', 'numeric', 'min:0'],
        ]);

        $count = 0;
        foreach ($data['rows'] as $row) {
            $month = Carbon::createFromFormat('Y-m-d', $row['month'].'-01')->startOfMonth();
            $existing = $employee->payslips()->whereDate('month', $month)->first();
            if ($existing && ! ($existing->data['imported'] ?? false)) {
                continue; // never overwrite a payslip the system generated
            }

            $structure = $employee->salaryStructureOn($month->copy()->endOfMonth());
            $gross = (float) $row['gross'];
            $tax = (float) $row['tax'];
            $other = (float) $row['other_deduction'];
            $net = round($gross - $tax - $other, 2);

            Payslip::updateOrCreate(['user_id' => $employee->id, 'month' => $month->toDateString()], [
                'gross' => $gross, 'earned' => $gross, 'deductions' => $tax + $other, 'net' => $net,
                'published_by' => $request->user()->id, 'published_at' => now(),
                'data' => [
                    'month' => $month->format('Y-m'),
                    'imported' => true,
                    'structure' => [
                        'basic' => $structure ? $structure->basic : $gross, 'house_rent' => $structure?->house_rent ?? 0,
                        'medical' => $structure?->medical ?? 0, 'transport' => $structure?->transport ?? 0,
                        'other_allowance' => $structure?->other_allowance ?? 0, 'other_deduction' => $other, 'tax' => $tax,
                    ],
                    'tax' => null,
                    'per_day' => null,
                    'days' => [],
                    'totals' => ['gross' => $gross, 'earned' => $gross, 'absence_deduction' => 0, 'fixed_deductions' => $tax + $other, 'net' => $net, 'absent_days' => 0],
                ],
            ]);
            $count++;
        }

        return back()->with($count ? 'success' : 'error', $count ? "{$count} past payslip(s) saved as already paid." : 'Nothing saved: those months already have a payslip.');
    }

    /** Record leave an employee already took (and was approved) before this system, so balances are right. */
    public function pastLeave(Request $request, User $employee, LeaveService $leaves): RedirectResponse
    {
        $data = $request->validate([
            'leave_type_id' => ['required', 'exists:leave_types,id'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $start = Carbon::parse($data['start_date']);
        $end = Carbon::parse($data['end_date']);
        if ($start->year !== $end->year) {
            throw ValidationException::withMessages(['end_date' => 'Record leave that spans two years as two entries.']);
        }

        $days = $leaves->workingDays($start, $end);
        if ($days === 0) {
            throw ValidationException::withMessages(['start_date' => 'The dates are all weekends or holidays.']);
        }
        if ($employee->leaveRequests()->whereIn('status', ['pending', 'approved'])->whereDate('start_date', '<=', $end)->whereDate('end_date', '>=', $start)->exists()) {
            throw ValidationException::withMessages(['start_date' => 'This employee already has leave in that period.']);
        }

        LeaveRequest::create([
            'user_id' => $employee->id, 'leave_type_id' => $data['leave_type_id'], 'start_date' => $start, 'end_date' => $end,
            'days' => $days, 'reason' => $data['reason'] ?? null, 'status' => 'approved', 'lead_cleared' => true,
            'reviewed_by' => $request->user()->id, 'reviewed_at' => now(), 'review_note' => 'Recorded by admin',
        ]);

        return back()->with('success', "Recorded {$days} day(s) of leave.");
    }

    public function increment(Request $request, User $employee): RedirectResponse
    {
        $data = $request->validate([
            'effective_date' => ['required', 'date'],
            'previous_salary' => ['nullable', 'numeric', 'min:0'],
            'new_salary' => ['required', 'numeric', 'min:0'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $data['previous_salary'] ??= $employee->salaryStructureOn($data['effective_date'])?->gross() ?? 0;

        $employee->increments()->create($data);

        return back()->with('success', 'Increment recorded. Add a new salary structure so payslips use the new pay.');
    }

    public function promotion(Request $request, User $employee): RedirectResponse
    {
        $data = $request->validate([
            'effective_date' => ['required', 'date'],
            'to_designation' => ['required', 'string', 'max:100'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $employee->promotions()->create([...$data, 'from_designation' => $employee->designation]);
        $employee->update(['designation' => $data['to_designation']]);

        return back()->with('success', 'Promotion recorded.');
    }

    public function asset(Request $request, User $employee): RedirectResponse
    {
        $employee->assets()->create($request->validate([
            'category' => ['required', 'in:device,facility'],
            'name' => ['required', 'string', 'max:150'],
            'identifier' => ['nullable', 'string', 'max:100'],
            'assigned_on' => ['nullable', 'date'],
            'note' => ['nullable', 'string', 'max:255'],
        ]));

        return back()->with('success', 'Asset assigned.');
    }

    public function destroyAsset(Asset $asset): RedirectResponse
    {
        $asset->delete();

        return back()->with('success', 'Asset removed.');
    }

    public function attendance(Request $request, User $employee): RedirectResponse
    {
        $data = $request->validate([
            'date' => ['required', 'date', 'before_or_equal:today'],
            'check_in' => ['nullable', 'date_format:H:i', 'required_without:check_out'],
            'check_out' => ['nullable', 'date_format:H:i', 'required_without:check_in'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $at = fn (?string $time) => $time ? Carbon::parse($data['date'].' '.$time) : null;

        $employee->attendances()->create([
            'date' => $data['date'],
            'check_in' => $at($data['check_in'] ?? null),
            'check_out' => $at($data['check_out'] ?? null),
            'source' => 'manual',
            'note' => $data['note'] ?? 'Added by admin',
        ]);

        return back()->with('success', 'Manual attendance added.');
    }

    public function destroyAttendance(Attendance $attendance): RedirectResponse
    {
        $attendance->delete();

        return back()->with('success', 'Attendance entry removed.');
    }
}
