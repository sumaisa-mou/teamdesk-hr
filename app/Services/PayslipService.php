<?php

namespace App\Services;

use App\Models\Holiday;
use App\Models\User;
use Carbon\CarbonInterface;
use Carbon\CarbonPeriod;
use Illuminate\Support\Carbon;

class PayslipService
{
    public function __construct(private AttendanceService $attendance, private LeaveService $leaveService, private TaxService $tax) {}

    /**
     * Months from the joining month up to last month that have no payslip yet, with the pay they would have had.
     * Used to enter salary that was already paid outside this system.
     *
     * @return list<array<string, mixed>>
     */
    public function missingPastMonths(User $user, int $limit = 36): array
    {
        $first = $user->salaryStructures()->orderBy('effective_from')->first();
        $from = $user->joining_date ? Carbon::parse($user->joining_date)->startOfMonth() : ($first ? Carbon::parse($first->effective_from)->startOfMonth() : null);
        if (! $from) {
            return [];
        }

        $last = today()->startOfMonth()->subMonthNoOverflow();
        $have = $user->payslips()->get()->map(fn ($p) => $p->month->format('Y-m'))->all();
        $rows = [];

        for ($m = $from->copy(); $m->lte($last) && count($rows) < $limit; $m->addMonthNoOverflow()) {
            if (in_array($m->format('Y-m'), $have, true)) {
                continue;
            }
            $structure = $user->salaryStructureOn($m->copy()->endOfMonth()) ?? $first;
            $fy = TaxService::fiscalYearOf($m);

            $rows[] = [
                'month' => $m->format('Y-m'),
                'label' => $m->format('F Y'),
                'gross' => $structure ? round($structure->gross(), 2) : 0,
                'other_deduction' => $structure ? (float) $structure->other_deduction : 0,
                'suggested_tax' => $this->tax->suggestedMonthlyTax($user, $fy),
            ];
        }

        return $rows;
    }

    /** Today's salary breakdown (earnings, deductions, estimated monthly tax) for the Job and Payslip pages. @return array<string, mixed>|null */
    public function current(User $user): ?array
    {
        $structure = $user->salaryStructureOn(now());
        if (! $structure) {
            return null;
        }

        $tax = $this->tax->monthlyTds($user, now());
        $taxAmount = $tax ? $tax['tds'] : $structure->tax;
        $deductions = $taxAmount + $structure->other_deduction;

        return [
            'effective_from' => $structure->effective_from->toDateString(),
            'components' => [...$structure->only(['basic', 'house_rent', 'medical', 'transport', 'other_allowance', 'other_deduction']), 'tax' => $taxAmount],
            'gross' => round($structure->gross(), 2),
            'deductions' => round($deductions, 2),
            'net' => round($structure->gross() - $deductions, 2),
            'tax' => $tax ? [
                'label' => $tax['label'],
                'override' => $tax['override'] || $tax['manual'],
                'credit' => $tax['credit'],
                'annual_tax' => $tax['annual']['net_payable'],
                'taxable' => $tax['annual']['taxable'],
            ] : null,
        ];
    }

    /**
     * Build a monthly payslip with a day-by-day salary breakdown.
     *
     * Each calendar day earns gross / days-in-month, except unpaid absences, which earn nothing.
     * Paid days: present, approved paid leave, public holidays and weekends. Fixed deductions
     * (tax etc.) come from the salary structure set by admin.
     *
     * @return array<string, mixed>
     */
    public function build(User $user, CarbonInterface $month): array
    {
        $start = $month->copy()->startOfMonth();
        $end = $month->copy()->endOfMonth();
        $structure = $user->salaryStructureOn($end);

        if (! $structure) {
            return ['month' => $start->format('Y-m'), 'structure' => null, 'days' => [], 'totals' => null];
        }

        $gross = $structure->gross();
        $daysInMonth = $start->daysInMonth;
        $perDay = $gross / $daysInMonth;

        $holidays = Holiday::whereBetween('date', [$start->toDateString(), $end->toDateString()])
            ->get()->keyBy(fn ($h) => $h->date->toDateString());

        $leaves = $user->leaveRequests()
            ->with('type')
            ->where('status', 'approved')
            ->whereDate('start_date', '<=', $end)
            ->whereDate('end_date', '>=', $start)
            ->get();

        $unpaidLeaveDates = $leaves->flatMap(fn ($l) => $this->leaveService->unpaidDates($l))->flip();

        $attendance = $this->attendance->summariesBetween($user, $start, $end);
        $joined = $user->joining_date;
        $today = now()->startOfDay();

        $rows = [];
        $earned = 0.0;
        $absentDays = 0;

        foreach (CarbonPeriod::create($start, $end) as $day) {
            $date = $day->toDateString();
            $summary = $attendance->get($date);
            $leave = $leaves->first(fn ($l) => $day->between($l->start_date, $l->end_date));

            $paid = true;
            if ($joined && $day->lt($joined)) {
                $status = 'not_joined';
                $paid = false;
            } elseif ($summary) {
                $status = $summary['is_late'] ? 'late' : 'present';
            } elseif ($holidays->has($date)) {
                $status = 'holiday';
            } elseif ($this->attendance->isWeekend($day)) {
                $status = 'weekend';
            } elseif ($leave) {
                $status = 'leave';
                $paid = $leave->type->is_paid && ! $unpaidLeaveDates->has($date);
            } elseif ($day->gt($today)) {
                $status = 'upcoming';
            } else {
                $status = 'absent';
                $paid = false;
                $absentDays++;
            }

            $amount = $paid ? $perDay : 0.0;
            $earned += $amount;

            $rows[] = [
                'date' => $date,
                'weekday' => $day->format('D'),
                'status' => $status,
                'check_in' => $summary['check_in'] ?? null,
                'check_out' => $summary['check_out'] ?? null,
                'amount' => round($amount, 2),
            ];
        }

        // Income tax comes from the tax rules when they are set up; otherwise the structure's fixed tax figure applies.
        $taxInfo = $this->tax->monthlyTds($user, $start);
        $taxAmount = $taxInfo ? $taxInfo['tds'] : $structure->tax;
        $deductions = $taxAmount + $structure->other_deduction;

        return [
            'month' => $start->format('Y-m'),
            'structure' => [...$structure->only(['basic', 'house_rent', 'medical', 'transport', 'other_allowance', 'other_deduction']), 'tax' => $taxAmount],
            'tax' => $taxInfo ? [
                'tds' => $taxInfo['tds'],
                'label' => $taxInfo['label'],
                'override' => $taxInfo['override'],
                'manual' => $taxInfo['manual'],
                'manual_note' => $taxInfo['manual_note'],
                'calculated' => $taxInfo['calculated'],
                'extra_paid' => $taxInfo['extra_paid'],
                'adjustment_per_month' => $taxInfo['adjustment_per_month'],
                'deducted_before' => $taxInfo['deducted_before'],
                'after_this_month' => $taxInfo['after_this_month'],
                'credit' => $taxInfo['credit'],
                'months_left' => $taxInfo['months_left'],
                'missing_months' => $taxInfo['missing_months'],
                'annual' => collect($taxInfo['annual'])->only(['salary', 'bonus', 'exempt', 'taxable', 'tax_before_rebate', 'rebate', 'net_payable', 'advance'])->all(),
            ] : null,
            'per_day' => round($perDay, 2),
            'days' => $rows,
            'totals' => [
                'gross' => round($gross, 2),
                'earned' => round($earned, 2),
                'absence_deduction' => round($gross - $earned, 2),
                'fixed_deductions' => round($deductions, 2),
                'net' => round($earned - $deductions, 2),
                'absent_days' => $absentDays,
            ],
        ];
    }
}
