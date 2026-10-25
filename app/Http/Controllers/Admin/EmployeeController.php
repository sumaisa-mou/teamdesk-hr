<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\LeaveType;
use App\Models\User;
use App\Services\LeaveService;
use App\Services\PayslipService;
use App\Services\TaxService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class EmployeeController extends Controller
{
    public function index(Request $request): Response
    {
        $isAdmin = $request->user()->isAdmin();

        $employees = User::query()
            ->when(! $isAdmin, fn ($q) => $q->where('is_active', true))
            ->when($request->query('search'), fn ($q, $s) => $q->where(fn ($q) => $q
                ->where('name', 'like', "%{$s}%")
                ->orWhere('email', 'like', "%{$s}%")
                ->orWhere('employee_code', 'like', "%{$s}%")
                ->orWhere('department', 'like', "%{$s}%")))
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'employee_code', 'department', 'designation', 'phone', 'joining_date', 'role', 'is_active']);

        return Inertia::render('employees/index', [
            'employees' => $employees,
            'search' => $request->query('search', ''),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('employees/create');
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            ...$this->rules(),
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            ...$this->salaryRules(),
        ]);

        $employee = new User(Arr::except($data, array_keys($this->salaryRules())));
        $employee->email_verified_at = now();
        $employee->save();

        // The salary breakdown is entered together with the employee so payslips work from day one.
        if (isset($data['basic'])) {
            $employee->salaryStructures()->create([
                'effective_from' => $data['effective_from'] ?? $employee->joining_date ?? today(),
                'basic' => $data['basic'],
                'house_rent' => $data['house_rent'] ?? 0,
                'medical' => $data['medical'] ?? 0,
                'transport' => $data['transport'] ?? 0,
                'other_allowance' => $data['other_allowance'] ?? 0,
                'other_deduction' => $data['other_deduction'] ?? 0,
            ]);
        }

        $past = $employee->joining_date && $employee->joining_date->lt(today()->startOfMonth());

        return to_route('admin.employees.show', $employee)->with('success', $past
            ? 'Employee created. They joined in a past month: enter the salary already paid and any leave already taken below.'
            : 'Employee created.'.(isset($data['basic']) ? '' : ' Now set their salary structure.'));
    }

    public function show(Request $request, User $employee, TaxService $tax, LeaveService $leaves, PayslipService $payslips): Response
    {
        $fy = (int) $request->query('fy', TaxService::fiscalYearOf(now()));
        $profile = $tax->profile($employee, $fy);
        $month = TaxService::fiscalYearOf(now()) === $fy ? now() : Carbon::create($fy, 7, 1);

        return Inertia::render('employees/show', [
            'pastPay' => ['months' => $employee->salaryStructures()->exists() ? $payslips->missingPastMonths($employee) : [], 'has_salary' => $employee->salaryStructures()->exists()],
            'leaveTypes' => LeaveType::orderBy('id')->get(['id', 'name']),
            'leaveYear' => now()->year,
            'leaveBalances' => $leaves->balances($employee, now()->year),
            'tax' => [
                'fiscal_year' => $fy,
                'label' => $fy.'-'.($fy + 1),
                'profile' => [
                    'bonus' => (float) $profile->bonus,
                    'actual_investment' => (float) $profile->actual_investment,
                    'rebate_basis' => $profile->rebate_basis ?? 'documented',
                    'savings_certificate' => (float) $profile->savings_certificate,
                    'advance_tax_paid' => (float) $profile->advance_tax_paid,
                    'tax_deducted_opening' => (float) $profile->tax_deducted_opening,
                    'monthly_tax_override' => $profile->monthly_tax_override,
                    'notes' => $profile->notes,
                ],
                'rules_found' => $tax->ruleSetFor($employee, $fy) !== null,
                'monthly' => $tax->monthlyTds($employee, $month),
                'ledger' => $tax->ledger($employee, $fy, $month),
                'month' => $month->format('Y-m'),
                'gender' => $employee->gender,
            ],
            'employee' => $employee->only([
                'id', 'name', 'email', 'role', 'employee_code', 'department', 'designation', 'phone', 'gender',
                'date_of_birth', 'address', 'emergency_contact_name', 'emergency_contact_phone', 'joining_date',
                'shift_start', 'shift_end', 'is_active',
            ]),
            'salary' => $employee->salaryStructureOn(now()),
            'salaryHistory' => $employee->salaryStructures()->orderByDesc('effective_from')->get(),
            'increments' => $employee->increments()->orderByDesc('effective_date')->get(),
            'promotions' => $employee->promotions()->orderByDesc('effective_date')->get(),
            'assets' => $employee->assets()->orderBy('category')->get(),
            'attendance' => $employee->attendances()->orderByDesc('date')->orderByDesc('check_in')->limit(15)->get()
                ->map(fn ($a) => [
                    'id' => $a->id,
                    'date' => $a->date->toDateString(),
                    'check_in' => $a->check_in?->format('H:i'),
                    'check_out' => $a->check_out?->format('H:i'),
                    'source' => $a->source,
                    'note' => $a->note,
                ]),
        ]);
    }

    public function update(Request $request, User $employee): RedirectResponse
    {
        $data = $request->validate([
            ...$this->rules(),
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($employee->id)],
            'password' => ['nullable', 'string', 'min:8'],
        ]);

        if ($employee->is($request->user())) {
            // Don't let an admin lock themselves out.
            $data['role'] = 'admin';
            $data['is_active'] = true;
        }

        if (empty($data['password'])) {
            unset($data['password']);
        }

        $employee->update($data);

        return back()->with('success', 'Employee updated.');
    }

    /** @return array<string, mixed> */
    private function salaryRules(): array
    {
        return [
            'effective_from' => ['nullable', 'date'],
            'basic' => ['nullable', 'numeric', 'min:0'],
            'house_rent' => ['nullable', 'numeric', 'min:0'],
            'medical' => ['nullable', 'numeric', 'min:0'],
            'transport' => ['nullable', 'numeric', 'min:0'],
            'other_allowance' => ['nullable', 'numeric', 'min:0'],
            'other_deduction' => ['nullable', 'numeric', 'min:0'],
        ];
    }

    /** @return array<string, mixed> */
    private function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'role' => ['required', 'in:admin,employee'],
            'employee_code' => ['nullable', 'string', 'max:50', Rule::unique('users', 'employee_code')->ignore(request()->route('employee'))],
            'department' => ['nullable', 'string', 'max:100'],
            'designation' => ['nullable', 'string', 'max:100'],
            'phone' => ['nullable', 'string', 'max:30'],
            'gender' => ['nullable', 'in:male,female,other'],
            'date_of_birth' => ['nullable', 'date'],
            'address' => ['nullable', 'string', 'max:500'],
            'emergency_contact_name' => ['nullable', 'string', 'max:100'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:30'],
            'joining_date' => ['nullable', 'date'],
            'shift_start' => ['required', 'date_format:H:i'],
            'shift_end' => ['required', 'date_format:H:i', 'after:shift_start'],
            'is_active' => ['required', 'boolean'],
        ];
    }
}
