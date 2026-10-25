<?php

namespace App\Services;

use App\Models\Payslip;
use App\Models\SalaryStructure;
use App\Models\TaxOverride;
use App\Models\TaxProfile;
use App\Models\TaxRuleSet;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;

/**
 * Salary income tax following the company "Tax Calculation Procedure on salary" sheet.
 *
 *   A  taxable income = yearly salary & bonus - exempt amount           (exempt = min(income x rate, cap))
 *   B  tax            = taxable income through the slabs
 *   C  rebate         = lowest of 3% of taxable income, 15% of actual investment, cap   (+ savings certificate)
 *   D  net payable    = B - C                                           (never below the minimum tax once above the threshold)
 *   E  advance tax already paid
 *   monthly TDS       = (D - E - tax already deducted this year) / months left in the fiscal year
 *
 * The last line is what keeps tax fair when figures change mid-year: if a rebate document arrives after
 * higher tax was deducted, the extra is simply absent from what is still owed and spread over the months left.
 */
class TaxService
{
    /** Bangladesh fiscal year runs July - June; 2026 means July 2026 - June 2027. */
    public static function fiscalYearOf(CarbonInterface $date): int
    {
        return $date->month >= 7 ? $date->year : $date->year - 1;
    }

    public function ruleSetFor(User $user, int $fiscalYear): ?TaxRuleSet
    {
        $key = $user->gender === 'female' ? 'female' : 'male';
        $sets = TaxRuleSet::where('key', $key)->orderBy('fiscal_year')->get();

        return $sets->where('fiscal_year', '<=', $fiscalYear)->last() ?? $sets->first();
    }

    public function profile(User $user, int $fiscalYear): TaxProfile
    {
        return TaxProfile::firstOrNew(['user_id' => $user->id, 'fiscal_year' => $fiscalYear]);
    }

    /** Projected income for the fiscal year: each employed month at the salary in force that month. */
    public function annualSalary(User $user, int $fiscalYear): ?float
    {
        $structures = $user->salaryStructures()->orderBy('effective_from')->orderBy('id')->get();
        if ($structures->isEmpty()) {
            return null;
        }

        $total = 0.0;
        for ($m = 0; $m < 12; $m++) {
            $end = Carbon::create($fiscalYear, 7, 1)->addMonthsNoOverflow($m)->endOfMonth();
            if ($user->joining_date && $user->joining_date->gt($end)) {
                continue;
            }
            /** @var SalaryStructure $s */
            $s = $structures->filter(fn ($x) => $x->effective_from->lte($end))->last() ?? $structures->first();
            $total += $s->gross();
        }

        return $total;
    }

    /**
     * The yearly calculation (A to E). Pure: depends only on the rules and figures given.
     *
     * @return array<string, mixed>
     */
    public function calculate(TaxRuleSet $rules, float $total, float $investment = 0, string $basis = 'documented', float $savingsCertificate = 0, float $advance = 0): array
    {
        $exempt = min($total * $rules->exempt_rate, $rules->exempt_cap);
        $taxable = max(0, $total - $exempt);

        $remaining = $taxable;
        $tax = 0.0;
        $slabs = [];
        foreach ($rules->slabs as $slab) {
            $width = $slab['width'] ?? null;
            $income = $width === null ? $remaining : min($remaining, (float) $width);
            $amount = $income * ((float) $slab['rate']) / 100;
            $slabs[] = ['income' => round($income, 2), 'rate' => (float) $slab['rate'], 'tax' => round($amount, 2)];
            $tax += $amount;
            $remaining -= $income;
        }

        $byIncome = $taxable * $rules->rebate_income_rate;
        $byInvestment = $investment * $rules->rebate_investment_rate;
        $cap = $rules->rebate_cap;
        // "assumed": until a document arrives, give the rebate the 3% / cap allow (the sheet's default view).
        $assumed = $basis === 'assumed' && $investment <= 0;
        $rebate = $assumed ? min($byIncome, $cap) : min($byIncome, $byInvestment, $cap);

        $net = max(0, $tax - $rebate - $savingsCertificate);
        $minApplied = false;
        if ($taxable > $rules->min_tax_threshold && $net < $rules->min_tax) {
            $net = $rules->min_tax;
            $minApplied = true;
        }

        return [
            'total' => round($total, 2),
            'exempt' => round($exempt, 2),
            'taxable' => round($taxable, 2),
            'slabs' => $slabs,
            'tax_before_rebate' => round($tax, 2),
            'rebate' => [
                'by_income' => round($byIncome, 2),
                'by_investment' => round($byInvestment, 2),
                'cap' => round($cap, 2),
                'assumed' => $assumed,
                'amount' => round($rebate, 2),
            ],
            'savings_certificate' => round($savingsCertificate, 2),
            'net_payable' => round($net, 2),
            'min_tax_applied' => $minApplied,
            'advance' => round($advance, 2),
            'after_advance' => round($net - $advance, 2),
            'monthly_even' => round(($net - $advance) / 12, 2),
            'investment_required' => $rules->rebate_investment_rate > 0 ? round(min($byIncome, $cap) / $rules->rebate_investment_rate, 2) : null,
        ];
    }

    /** The yearly calculation for an employee, or null when no rules or no salary exist yet. @return array<string, mixed>|null */
    public function annual(User $user, int $fiscalYear): ?array
    {
        $rules = $this->ruleSetFor($user, $fiscalYear);
        $salary = $this->annualSalary($user, $fiscalYear);
        if (! $rules || $salary === null) {
            return null;
        }

        $p = $this->profile($user, $fiscalYear);

        return [
            ...$this->calculate($rules, $salary + (float) $p->bonus, (float) $p->actual_investment, $p->rebate_basis ?? 'documented', (float) $p->savings_certificate, (float) $p->advance_tax_paid),
            'salary' => round($salary, 2),
            'bonus' => round((float) $p->bonus, 2),
            'rule_key' => $rules->key,
        ];
    }

    /**
     * Tax to deduct (TDS) from the payslip of the given month, adjusted for everything already deducted.
     *
     * @return array<string, mixed>|null null when tax isn't configured for this employee
     */
    public function monthlyTds(User $user, CarbonInterface $month): ?array
    {
        $month = $month->copy()->startOfMonth();
        $fy = self::fiscalYearOf($month);
        $annual = $this->annual($user, $fy);
        if (! $annual) {
            return null;
        }

        $profile = $this->profile($user, $fy);
        $fyStart = Carbon::create($fy, 7, 1)->startOfDay();
        $monthsLeft = (int) $month->diffInMonths(Carbon::create($fy + 1, 6, 1)) + 1;

        $paidSlips = Payslip::where('user_id', $user->id)
            ->whereDate('month', '>=', $fyStart)->whereDate('month', '<', $month)->get();
        $deductedBefore = round($paidSlips->sum(fn (Payslip $p) => (float) ($p->data['tax']['tds'] ?? $p->data['structure']['tax'] ?? 0)) + (float) $profile->tax_deducted_opening, 2);

        $joined = $user->joining_date ? Carbon::parse($user->joining_date)->startOfMonth()->max($fyStart) : $fyStart;
        $missing = 0;
        for ($d = $joined->copy(); $d->lt($month); $d->addMonthNoOverflow()) {
            $missing += $paidSlips->contains(fn (Payslip $p) => $p->month->isSameMonth($d)) ? 0 : 1;
        }

        $needed = round($annual['net_payable'] - (float) $profile->advance_tax_paid - $deductedBefore, 2);
        $calculated = max(0, round($needed / max(1, $monthsLeft), 2));
        $employedMonths = (int) $joined->diffInMonths(Carbon::create($fy + 1, 6, 1)) + 1;
        $evenShare = max(0, round(($annual['net_payable'] - (float) $profile->advance_tax_paid) / max(1, $employedMonths), 2));

        // Priority: tax set by hand for this exact month, then a fixed monthly figure, then the calculation.
        $manual = TaxOverride::where('user_id', $user->id)->whereDate('month', $month)->first();
        $fixed = $profile->monthly_tax_override !== null;
        $tds = $manual ? (float) $manual->amount : ($fixed ? (float) $profile->monthly_tax_override : $calculated);

        // What an even spread would have collected by now versus what was really deducted.
        $elapsed = (int) $joined->diffInMonths($month);
        $employed = $elapsed + $monthsLeft;
        $fairShare = round(($annual['net_payable'] - (float) $profile->advance_tax_paid) * $elapsed / max(1, $employed), 2);
        $extraPaid = round($deductedBefore - $fairShare, 2);

        return [
            'fiscal_year' => $fy,
            'label' => $fy.'-'.($fy + 1),
            'tds' => $tds,
            'calculated' => $calculated,
            'even_share' => $evenShare,                // the year's tax spread evenly over the months employed
            'manual' => $manual !== null,
            'manual_note' => $manual?->note,
            'override' => $fixed && ! $manual,
            'annual' => $annual,
            'deducted_before' => $deductedBefore,
            'still_owed' => $needed,                   // before this month's deduction
            'after_this_month' => round($needed - $tds, 2),
            'credit' => ($fixed || $manual) ? 0.0 : max(0, round(-$needed, 2)),   // already paid more than the year needs
            'fair_share' => $fairShare,
            'extra_paid' => $extraPaid,                // positive: paid ahead of an even spread, negative: behind
            'adjustment_per_month' => $extraPaid > 0 ? round($extraPaid / max(1, $monthsLeft), 2) : 0.0,
            'months_left' => $monthsLeft,
            'missing_months' => $missing,
        ];
    }

    /**
     * Month-by-month view of the fiscal year: what was deducted, what is planned, and the running position
     * against an even spread. Future months show the amount the current calculation would deduct.
     *
     * @return list<array<string, mixed>>
     */
    public function ledger(User $user, int $fiscalYear, CarbonInterface $asOf): array
    {
        $current = $this->monthlyTds($user, $asOf);
        if (! $current) {
            return [];
        }

        $fyStart = Carbon::create($fiscalYear, 7, 1)->startOfDay();
        $joined = $user->joining_date ? Carbon::parse($user->joining_date)->startOfMonth()->max($fyStart) : $fyStart;
        $published = Payslip::where('user_id', $user->id)->whereDate('month', '>=', $fyStart)->whereDate('month', '<=', Carbon::create($fiscalYear + 1, 6, 1))->get()->keyBy(fn (Payslip $p) => $p->month->format('Y-m'));
        $manual = TaxOverride::where('user_id', $user->id)->get()->keyBy(fn ($o) => $o->month->format('Y-m'));
        $profile = $this->profile($user, $fiscalYear);
        $employed = (int) $joined->diffInMonths(Carbon::create($fiscalYear + 1, 6, 1)) + 1;
        $evenShare = ($current['annual']['net_payable'] - (float) $profile->advance_tax_paid) / max(1, $employed);

        $rows = [];
        $running = (float) $profile->tax_deducted_opening;
        $asOfKey = $asOf->copy()->startOfMonth()->format('Y-m');
        $n = 0;

        for ($m = $joined->copy(); $m->lte(Carbon::create($fiscalYear + 1, 6, 1)); $m->addMonthNoOverflow()) {
            $key = $m->format('Y-m');
            $n++;
            $slip = $published->get($key);

            if ($slip) {
                $amount = (float) ($slip->data['tax']['tds'] ?? $slip->data['structure']['tax'] ?? 0);
                $status = 'published';
            } elseif ($key < $asOfKey) {
                $amount = 0.0;
                $status = 'missing';
            } else {
                $amount = $key === $asOfKey ? $current['tds'] : (float) ($manual->get($key)->amount ?? $current['tds']);
                $status = $key === $asOfKey ? 'this_month' : 'upcoming';
            }

            $running += $amount;
            $rows[] = [
                'month' => $key,
                'status' => $status,
                'amount' => round($amount, 2),
                'manual' => $manual->has($key),
                'note' => $manual->get($key)?->note,
                'cumulative' => round($running, 2),
                'even_cumulative' => round($evenShare * $n, 2),
            ];
        }

        return $rows;
    }

    /** What an even spread of the year's tax comes to per employed month; a starting guess for tax paid outside the system. */
    public function suggestedMonthlyTax(User $user, int $fiscalYear): float
    {
        $annual = $this->annual($user, $fiscalYear);
        if (! $annual) {
            return 0.0;
        }

        $fyStart = Carbon::create($fiscalYear, 7, 1)->startOfDay();
        $joined = $user->joining_date ? Carbon::parse($user->joining_date)->startOfMonth()->max($fyStart) : $fyStart;
        $employed = (int) $joined->diffInMonths(Carbon::create($fiscalYear + 1, 6, 1)) + 1;
        $profile = $this->profile($user, $fiscalYear);

        return max(0, round(($annual['net_payable'] - (float) $profile->advance_tax_paid) / max(1, $employed), 2));
    }
}
