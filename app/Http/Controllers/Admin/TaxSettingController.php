<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Payslip;
use App\Models\TaxRuleSet;
use App\Models\User;
use App\Services\TaxService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class TaxSettingController extends Controller
{
    private const FIELDS = ['exempt_rate', 'exempt_cap', 'rebate_income_rate', 'rebate_investment_rate', 'rebate_cap', 'min_tax', 'min_tax_threshold'];

    public function index(Request $request): Response
    {
        $fy = (int) $request->query('fy', TaxService::fiscalYearOf(now()));

        return Inertia::render('admin/tax', [
            'fiscal_year' => $fy,
            'label' => $fy.'-'.($fy + 1),
            'years' => TaxRuleSet::distinct()->orderBy('fiscal_year')->pluck('fiscal_year'),
            'sets' => TaxRuleSet::where('fiscal_year', $fy)->get()->keyBy('key'),
        ]);
    }

    /** Everyone's tax position for a month: what each person owes, has paid, and will be deducted. */
    public function employees(Request $request, TaxService $tax): Response
    {
        $month = preg_match('/^\d{4}-\d{2}$/', (string) $request->query('month'))
            ? Carbon::createFromFormat('Y-m-d', $request->query('month').'-01')->startOfMonth()
            : today()->startOfMonth();
        $fy = TaxService::fiscalYearOf($month);
        $published = Payslip::whereDate('month', $month)->pluck('user_id');

        $rows = User::where('is_active', true)->orderBy('name')->get()->map(function (User $u) use ($tax, $month, $fy, $published) {
            $t = $tax->monthlyTds($u, $month);
            $profile = $tax->profile($u, $fy);

            return [
                ...$u->only(['id', 'name', 'employee_code', 'gender']),
                'rules' => $tax->ruleSetFor($u, $fy)?->key,
                'has_salary' => $tax->annualSalary($u, $fy) !== null,
                'published' => $published->contains($u->id),
                'investment' => (float) $profile->actual_investment,
                'tax' => $t ? [
                    'annual_tax' => $t['annual']['net_payable'],
                    'taxable' => $t['annual']['taxable'],
                    'rebate' => $t['annual']['rebate']['amount'],
                    'rebate_assumed' => $t['annual']['rebate']['assumed'],
                    'tds' => $t['tds'],
                    'calculated' => $t['calculated'],
                    'manual' => $t['manual'],
                    'manual_note' => $t['manual_note'],
                    'fixed' => $t['override'],
                    'deducted_before' => $t['deducted_before'],
                    'still_owed' => $t['still_owed'],
                    'extra_paid' => $t['extra_paid'],
                    'adjustment_per_month' => $t['adjustment_per_month'],
                    'credit' => $t['credit'],
                    'missing_months' => $t['missing_months'],
                    'months_left' => $t['months_left'],
                ] : null,
            ];
        });

        return Inertia::render('admin/tax-employees', [
            'month' => $month->format('Y-m'),
            'label' => $fy.'-'.($fy + 1),
            'rows' => $rows,
        ]);
    }

    public function update(Request $request, TaxRuleSet $ruleSet): RedirectResponse
    {
        $ruleSet->update($this->validated($request));

        return back()->with('success', ucfirst($ruleSet->key).' tax rules saved.');
    }

    /** Start a new fiscal year from an existing one, then adjust the rates. */
    public function copy(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'from' => ['required', 'integer'],
            'to' => ['required', 'integer', 'different:from'],
        ]);

        $sets = TaxRuleSet::where('fiscal_year', $data['from'])->get();
        if ($sets->isEmpty()) {
            return back()->with('error', 'There are no rules to copy from that year.');
        }

        foreach ($sets as $set) {
            TaxRuleSet::updateOrCreate(['key' => $set->key, 'fiscal_year' => $data['to']], $set->only([...self::FIELDS, 'slabs']));
        }

        return to_route('admin.tax.index', ['fy' => $data['to']])->with('success', "Copied to {$data['to']}-".($data['to'] + 1).'.');
    }

    /** Live calculator on the settings page: runs unsaved rules and inputs through the real engine. */
    public function preview(Request $request, TaxService $tax): JsonResponse
    {
        $rules = new TaxRuleSet($this->validated($request));
        $inputs = $request->validate([
            'total' => ['required', 'numeric', 'min:0'],
            'investment' => ['nullable', 'numeric', 'min:0'],
            'basis' => ['nullable', 'in:documented,assumed'],
            'savings_certificate' => ['nullable', 'numeric', 'min:0'],
            'advance' => ['nullable', 'numeric', 'min:0'],
        ]);

        return response()->json($tax->calculate(
            $rules, (float) $inputs['total'], (float) ($inputs['investment'] ?? 0), $inputs['basis'] ?? 'documented',
            (float) ($inputs['savings_certificate'] ?? 0), (float) ($inputs['advance'] ?? 0),
        ));
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'exempt_rate' => ['required', 'numeric', 'between:0,1'],
            'exempt_cap' => ['required', 'numeric', 'min:0'],
            'rebate_income_rate' => ['required', 'numeric', 'between:0,1'],
            'rebate_investment_rate' => ['required', 'numeric', 'between:0,1'],
            'rebate_cap' => ['required', 'numeric', 'min:0'],
            'min_tax' => ['required', 'numeric', 'min:0'],
            'min_tax_threshold' => ['required', 'numeric', 'min:0'],
            'slabs' => ['required', 'array', 'min:1', 'max:15'],
            'slabs.*.width' => ['nullable', 'numeric', 'gt:0'],
            'slabs.*.rate' => ['required', 'numeric', 'between:0,100'],
        ]);

        $widths = collect($data['slabs'])->pluck('width');
        if ($widths->last() !== null || $widths->slice(0, -1)->contains(null)) {
            throw ValidationException::withMessages(['slabs' => 'Every band needs an income width except the last one, which covers the rest of the income.']);
        }

        $data['slabs'] = collect($data['slabs'])->map(fn ($s) => ['width' => $s['width'] === null ? null : (float) $s['width'], 'rate' => (float) $s['rate']])->all();

        return $data;
    }
}
