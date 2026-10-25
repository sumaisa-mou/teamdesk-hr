<?php

use App\Models\LeaveType;
use App\Models\Payslip;
use App\Models\TaxRuleSet;
use App\Models\User;
use App\Services\TaxService;
use Database\Seeders\TaxRuleSeeder;
use Illuminate\Support\Carbon;

beforeEach(function () {
    $this->travelTo(Carbon::parse('2026-10-14 10:00:00'));
    $this->seed(TaxRuleSeeder::class);
    $this->tax = app(TaxService::class);
    $this->admin = User::factory()->create(['role' => 'admin']);
    $this->employee = User::factory()->create(['gender' => 'male', 'joining_date' => '2026-01-01']);
    // 100,000 a month = 1,200,000 a year
    $this->employee->salaryStructures()->create(['effective_from' => '2026-01-01', 'basic' => 100000]);
    $this->publish = fn (string $month) => $this->actingAs($this->admin)->post('/admin/payslips/publish', ['month' => $month, 'user_ids' => [$this->employee->id]]);
    $this->tds = fn (string $month) => $this->tax->monthlyTds($this->employee, Carbon::parse($month.'-01'))['tds'];
});

it('matches the male sheet: 10,000,000 a year', function () {
    $r = $this->tax->calculate(TaxRuleSet::where('key', 'male')->first(), 10_000_000, basis: 'assumed', advance: 25_000);

    expect($r['exempt'])->toBe(500000.0)->and($r['taxable'])->toBe(9500000.0)
        ->and(array_column($r['slabs'], 'income'))->toBe([400000.0, 300000.0, 400000.0, 500000.0, 2000000.0, 5900000.0])
        ->and(array_column($r['slabs'], 'tax'))->toBe([0.0, 30000.0, 60000.0, 100000.0, 500000.0, 1770000.0])
        ->and($r['tax_before_rebate'])->toBe(2460000.0)
        ->and($r['rebate']['amount'])->toBe(285000.0)
        ->and($r['net_payable'])->toBe(2175000.0)
        ->and($r['after_advance'])->toBe(2150000.0)
        ->and($r['monthly_even'])->toBe(179166.67);
});

it('matches the female sheet: 5,000,000 a year', function () {
    $r = $this->tax->calculate(TaxRuleSet::where('key', 'female')->first(), 5_000_000, basis: 'assumed');

    expect($r['taxable'])->toBe(4500000.0)
        ->and(array_column($r['slabs'], 'income'))->toBe([450000.0, 300000.0, 400000.0, 500000.0, 2000000.0, 850000.0])
        ->and($r['tax_before_rebate'])->toBe(945000.0)
        ->and($r['rebate']['amount'])->toBe(135000.0)
        ->and($r['net_payable'])->toBe(810000.0)
        ->and($r['monthly_even'])->toBe(67500.0);
});

it('takes the lowest of the three rebate limits and applies the minimum tax', function () {
    $male = TaxRuleSet::where('key', 'male')->first();

    // documented basis: no proof, no rebate; 160,000 invested gives 15% = 24,000 which is below 3% of 800,000 (24,000: equal)
    expect($this->tax->calculate($male, 1_200_000)['rebate']['amount'])->toBe(0.0)
        ->and($this->tax->calculate($male, 1_200_000, 100_000)['rebate']['amount'])->toBe(15000.0)
        ->and($this->tax->calculate($male, 1_200_000, 5_000_000)['rebate']['amount'])->toBe(24000.0) // capped by 3% of income
        ->and($this->tax->calculate($male, 100_000_000, 99_000_000)['rebate']['amount'])->toBe(1_000_000.0); // capped by 10 lakh

    // taxable 400,000 is above the 350,000 threshold but the slabs give 0 tax: minimum 5,000 applies
    $min = $this->tax->calculate($male, 600_000);
    expect($min['net_payable'])->toBe(5000.0)->and($min['min_tax_applied'])->toBeTrue();
    expect($this->tax->calculate($male, 450_000)['net_payable'])->toBe(0.0); // taxable 300,000, below threshold
});

it('picks the female or male rules from the employee gender', function () {
    expect($this->tax->ruleSetFor($this->employee, 2026)->key)->toBe('male');
    $this->employee->update(['gender' => 'female']);
    expect($this->tax->ruleSetFor($this->employee->fresh(), 2026)->key)->toBe('female');
    $this->employee->update(['gender' => null]);
    expect($this->tax->ruleSetFor($this->employee->fresh(), 2026)->key)->toBe('male');
    // an earlier or later year with no rules of its own falls back to the nearest set
    expect($this->tax->ruleSetFor($this->employee->fresh(), 2030)->fiscal_year)->toBe(2026)->and($this->tax->ruleSetFor($this->employee->fresh(), 2020)->fiscal_year)->toBe(2026);
});

it('spreads a tax change over the months that are left', function () {
    // 1.2M a year: taxable 800,000, tax 45,000, no rebate until a document arrives -> 3,750 a month
    expect(($this->tds)('2026-07'))->toBe(3750.0);
    ($this->publish)('2026-07');
    ($this->publish)('2026-08');
    expect(Payslip::count())->toBe(2)->and(Payslip::first()->data['tax']['tds'])->toEqual(3750);
    expect(($this->tds)('2026-09'))->toBe(3750.0); // nothing has changed yet

    // the rebate document arrives: 160,000 invested -> rebate 24,000 -> yearly tax 21,000
    $this->actingAs($this->admin)->put("/admin/employees/{$this->employee->id}/tax-profile", [
        'fiscal_year' => 2026, 'bonus' => 0, 'actual_investment' => 160000, 'rebate_basis' => 'documented',
        'savings_certificate' => 0, 'advance_tax_paid' => 0, 'tax_deducted_opening' => 0, 'monthly_tax_override' => null,
    ])->assertSessionHasNoErrors();

    // 7,500 already deducted; 13,500 still owed over the 10 months Sep-Jun
    $sep = $this->tax->monthlyTds($this->employee, Carbon::parse('2026-09-01'));
    expect($sep['annual']['net_payable'])->toBe(21000.0)->and($sep['deducted_before'])->toBe(7500.0)
        ->and($sep['still_owed'])->toBe(13500.0)->and($sep['months_left'])->toBe(10)->and($sep['tds'])->toBe(1350.0);

    // across the year the employee pays exactly the right total: 2 x 3,750 + 10 x 1,350 = 21,000
    expect(7500 + 10 * 1350)->toBe(21000);
});

it('carries an overpayment as credit and deducts nothing until it is used up', function () {
    ($this->publish)('2026-07');
    $this->actingAs($this->admin)->put("/admin/employees/{$this->employee->id}/tax-profile", [
        'fiscal_year' => 2026, 'bonus' => 0, 'actual_investment' => 160000, 'rebate_basis' => 'documented',
        'savings_certificate' => 0, 'advance_tax_paid' => 0, 'tax_deducted_opening' => 30000, 'monthly_tax_override' => null,
    ]);

    // yearly tax 21,000 but 33,750 already deducted: 12,750 over, so no tax now
    $aug = $this->tax->monthlyTds($this->employee, Carbon::parse('2026-08-01'));
    expect($aug['tds'])->toEqual(0)->and($aug['credit'])->toEqual(12750);
});

it('lets admin fix a monthly tax and records advance tax', function () {
    $this->actingAs($this->admin)->put("/admin/employees/{$this->employee->id}/tax-profile", [
        'fiscal_year' => 2026, 'bonus' => 0, 'actual_investment' => 0, 'rebate_basis' => 'documented',
        'savings_certificate' => 0, 'advance_tax_paid' => 0, 'tax_deducted_opening' => 0, 'monthly_tax_override' => 2000,
    ]);
    expect(($this->tds)('2026-09'))->toBe(2000.0);

    $this->put("/admin/employees/{$this->employee->id}/tax-profile", [
        'fiscal_year' => 2026, 'bonus' => 0, 'actual_investment' => 0, 'rebate_basis' => 'documented',
        'savings_certificate' => 0, 'advance_tax_paid' => 9000, 'tax_deducted_opening' => 0, 'monthly_tax_override' => null,
    ]);
    // (45,000 - 9,000) / 12
    expect(($this->tds)('2026-07'))->toBe(3000.0);
});

it('puts the tax on the payslip and warns about unpublished earlier months', function () {
    ($this->publish)('2026-10')->assertSessionHas('success');
    $slip = Payslip::sole();

    expect($slip->data['tax']['tds'])->toEqual(5000)         // (45,000 - 0) / 9 months left (Oct-Jun)
        ->and($slip->data['tax']['missing_months'])->toBe(3) // Jul, Aug, Sep were never published
        ->and($slip->data['structure']['tax'])->toEqual(5000)
        ->and($slip->deductions)->toBe(5000.0)
        ->and($slip->net)->toBe($slip->earned - 5000.0);
});

it('keeps using the fixed salary-structure tax when no rules are configured', function () {
    TaxRuleSet::query()->delete();
    $this->employee->salaryStructures()->latest('id')->first()->update(['tax' => 1000]);

    ($this->publish)('2026-09');
    expect(Payslip::sole()->data['structure']['tax'])->toEqual(1000)->and(Payslip::sole()->data['tax'])->toBeNull();
});

it('shows the salary breakdown with tax on the job and payslip pages', function () {
    $this->actingAs($this->employee)->get('/job')->assertInertia(fn ($p) => $p
        ->where('salary.gross', 100000)->where('salary.components.tax', 5000)->where('salary.components.basic', 100000)
        ->where('salary.net', 95000)->where('salary.tax.annual_tax', 45000));

    $this->get('/payslip')->assertInertia(fn ($p) => $p->where('current.net', 95000));
});

it('adds the salary breakdown when an employee is created', function () {
    $payload = [
        'name' => 'New Hire', 'email' => 'new@example.com', 'password' => 'secret-pass-1', 'role' => 'employee', 'gender' => 'female',
        'shift_start' => '09:00', 'shift_end' => '18:00', 'is_active' => true, 'joining_date' => '2026-10-01',
        'basic' => 40000, 'house_rent' => 16000, 'medical' => 4000, 'transport' => 2000, 'other_allowance' => 1000, 'other_deduction' => 500,
    ];
    $this->actingAs($this->admin)->post('/admin/employees', $payload)->assertSessionHasNoErrors();

    $s = User::where('email', 'new@example.com')->first()->salaryStructures()->sole();
    expect($s->gross())->toBe(63000.0)->and($s->effective_from->toDateString())->toBe('2026-10-01')->and($s->other_deduction)->toBe(500.0);

    // salary is optional: an employee can be added first and priced later
    $this->post('/admin/employees', [...$payload, 'email' => 'later@example.com', 'basic' => null])->assertSessionHasNoErrors();
    expect(User::where('email', 'later@example.com')->first()->salaryStructures()->count())->toBe(0);
});

it('lets admin edit tax rules, copy a year forward and preview with unsaved figures', function () {
    $male = TaxRuleSet::where('key', 'male')->first();
    $rules = [...$male->only(['exempt_rate', 'exempt_cap', 'rebate_income_rate', 'rebate_investment_rate', 'rebate_cap', 'min_tax', 'min_tax_threshold']), 'slabs' => $male->slabs];

    $this->actingAs($this->employee)->put("/admin/tax/{$male->id}", $rules)->assertForbidden();
    $this->actingAs($this->employee)->postJson('/admin/tax/preview', [...$rules, 'total' => 1])->assertForbidden();

    $this->actingAs($this->admin)->put("/admin/tax/{$male->id}", [...$rules, 'min_tax' => 6000])->assertSessionHasNoErrors();
    expect($male->fresh()->min_tax)->toBe(6000.0);

    // slab validation: the last band must be open-ended and the others must have a width
    $this->put("/admin/tax/{$male->id}", [...$rules, 'slabs' => [['width' => 100, 'rate' => 5]]])->assertSessionHasErrors('slabs');
    $this->put("/admin/tax/{$male->id}", [...$rules, 'slabs' => [['width' => null, 'rate' => 5], ['width' => null, 'rate' => 9]]])->assertSessionHasErrors('slabs');

    $this->post('/admin/tax/copy', ['from' => 2026, 'to' => 2027])->assertRedirect();
    expect(TaxRuleSet::where('fiscal_year', 2027)->count())->toBe(2);

    // what-if: change the first band to 500,000 without saving, and the preview follows
    $slabs = $male->slabs;
    $slabs[0]['width'] = 500000;
    $json = $this->postJson('/admin/tax/preview', [...$rules, 'slabs' => $slabs, 'total' => 10_000_000, 'basis' => 'assumed'])->assertOk()->json();
    expect($json['slabs'][0]['income'])->toBe(500000)->and($json['taxable'])->toBe(9500000);
    expect($male->fresh()->slabs[0]['width'])->toBe(400000);

    $this->get('/admin/tax?fy=2026')->assertOk()->assertInertia(fn ($p) => $p->has('sets.male')->has('sets.female'));
});

it('works out how much extra was paid and spreads it over the upcoming months', function () {
    // no rebate proof: 3,750 a month, 2 months deducted = 7,500
    ($this->publish)('2026-07');
    ($this->publish)('2026-08');

    // the proof arrives: tax for the year drops to 21,000 (1,750 a month)
    $this->actingAs($this->admin)->put("/admin/employees/{$this->employee->id}/tax-profile", [
        'fiscal_year' => 2026, 'bonus' => 0, 'actual_investment' => 160000, 'rebate_basis' => 'documented',
        'savings_certificate' => 0, 'advance_tax_paid' => 0, 'tax_deducted_opening' => 0, 'monthly_tax_override' => null,
    ]);

    $sep = $this->tax->monthlyTds($this->employee, Carbon::parse('2026-09-01'));
    expect($sep['fair_share'])->toBe(3500.0)                  // 2 months x 1,750 should have been deducted
        ->and($sep['extra_paid'])->toBe(4000.0)               // 7,500 was actually deducted
        ->and($sep['adjustment_per_month'])->toBe(400.0)      // taken off each of the 10 months left
        ->and($sep['calculated'])->toBe(1350.0)               // 1,750 - 400
        ->and($sep['tds'])->toBe(1350.0);

    // the month-by-month ledger tells the same story
    $ledger = collect($this->tax->ledger($this->employee, 2026, Carbon::parse('2026-09-01')));
    expect($ledger)->toHaveCount(12)
        ->and($ledger[0])->toMatchArray(['month' => '2026-07', 'status' => 'published', 'amount' => 3750.0])
        ->and($ledger[2])->toMatchArray(['month' => '2026-09', 'status' => 'this_month', 'amount' => 1350.0])
        ->and($ledger[11]['cumulative'])->toBe(21000.0)        // adds up to exactly the year's tax
        ->and($ledger[11]['even_cumulative'])->toBe(21000.0);
});

it('lets admin set the tax for one month by hand and recalculates the rest around it', function () {
    $this->actingAs($this->employee)->put("/admin/employees/{$this->employee->id}/tax-override", ['month' => '2026-09', 'amount' => 100])->assertForbidden();

    // Sep set to 0 by hand (e.g. waiver); the 45,000 year then falls on the other months
    $this->actingAs($this->admin)->put("/admin/employees/{$this->employee->id}/tax-override", ['month' => '2026-09', 'amount' => 0, 'note' => 'Waived'])->assertSessionHasNoErrors();
    $sep = $this->tax->monthlyTds($this->employee, Carbon::parse('2026-09-01'));
    expect($sep['tds'])->toBe(0.0)->and($sep['manual'])->toBeTrue()->and($sep['manual_note'])->toBe('Waived')->and($sep['calculated'])->toBe(4500.0); // Jul and Aug were never published, so the year's 45,000 falls on the 10 months left

    // publishing uses the manual figure and the payslip says so
    ($this->publish)('2026-09');
    $slip = Payslip::sole();
    expect($slip->data['tax']['tds'])->toEqual(0)->and($slip->data['tax']['manual'])->toBeTrue();

    // October recalculates: 45,000 still owed over the 9 months left (Oct-Jun)
    expect(($this->tds)('2026-10'))->toBe(5000.0);

    // a manual month survives other months being manual too, and can be cleared
    $this->put("/admin/employees/{$this->employee->id}/tax-override", ['month' => '2026-10', 'amount' => 1234.5]);
    expect(($this->tds)('2026-10'))->toBe(1234.5);
    $this->delete("/admin/employees/{$this->employee->id}/tax-override/2026-10")->assertRedirect();
    expect(($this->tds)('2026-10'))->toBe(5000.0);
    $this->put("/admin/employees/{$this->employee->id}/tax-override", ['month' => 'bad', 'amount' => 1])->assertSessionHasErrors('month');
    $this->put("/admin/employees/{$this->employee->id}/tax-override", ['month' => '2026-10', 'amount' => -5])->assertSessionHasErrors('amount');

    // payslip already published for that month: the admin is told to regenerate
    $this->put("/admin/employees/{$this->employee->id}/tax-override", ['month' => '2026-09', 'amount' => 50])->assertSessionHas('success', fn ($m) => str_contains($m, 'regenerate'));
});

it('shows every employee\'s tax position for a month', function () {
    $this->employee->update(['gender' => 'female']);
    $other = User::factory()->create(['gender' => 'male', 'joining_date' => '2026-01-01']); // no salary yet
    ($this->publish)('2026-10');

    $this->actingAs($this->employee)->get('/admin/tax/employees')->assertForbidden();
    $this->actingAs($this->admin)->get('/admin/tax/employees?month=2026-10')->assertOk()->assertInertia(function ($page) use ($other) {
        $rows = collect($page->toArray()['props']['rows'])->keyBy('id');
        $mine = $rows[$this->employee->id];

        expect($page->toArray()['props']['label'])->toBe('2026-2027')
            ->and($mine['rules'])->toBe('female')->and($mine['published'])->toBeTrue()
            ->and($mine['tax']['annual_tax'])->toBeGreaterThanOrEqual(0)
            ->and($rows[$other->id]['has_salary'])->toBeFalse()->and($rows[$other->id]['tax'])->toBeNull();
    });
});

it('gives the employee page a ledger and manual overrides to edit', function () {
    $this->actingAs($this->admin)->put("/admin/employees/{$this->employee->id}/tax-override", ['month' => '2026-11', 'amount' => 777]);

    $this->get("/admin/employees/{$this->employee->id}")->assertOk()->assertInertia(fn ($p) => $p
        ->has('tax.ledger', 12)->where('tax.ledger.4.manual', true)->where('tax.ledger.4.amount', 777)
        ->where('tax.monthly.extra_paid', fn ($v) => is_numeric($v)));
});

it('lets admin enter salary already paid for someone who joined in August', function () {
    $hire = User::factory()->create(['gender' => 'male', 'joining_date' => '2026-08-01']);
    $this->actingAs($this->admin)->post('/admin/employees/'.$hire->id.'/past-payslips', ['rows' => []])->assertSessionHasErrors('rows');
    $hire->salaryStructures()->create(['effective_from' => '2026-08-01', 'basic' => 100000, 'other_deduction' => 200]);

    // Aug and Sep are offered (Oct is the current month, so it is not "past")
    $page = $this->get("/admin/employees/{$hire->id}");
    $page->assertInertia(fn ($p) => $p->where('pastPay.has_salary', true)->has('pastPay.months', 2)
        ->where('pastPay.months.0.month', '2026-08')->where('pastPay.months.0.gross', 100000)->where('pastPay.months.0.other_deduction', 200));

    $rows = [
        ['month' => '2026-08', 'gross' => 100000, 'tax' => 3000, 'other_deduction' => 200],
        ['month' => '2026-09', 'gross' => 100000, 'tax' => 3000, 'other_deduction' => 200],
    ];
    $this->post("/admin/employees/{$hire->id}/past-payslips", ['rows' => $rows])->assertSessionHas('success');

    $aug = $hire->payslips()->whereDate('month', '2026-08-01')->sole();
    expect($aug->net)->toBe(96800.0)->and($aug->data['imported'])->toBeTrue()->and($aug->data['days'])->toBe([]);

    // no longer offered, and the tax engine counts it as deducted: no catch-up for Aug/Sep
    $this->get("/admin/employees/{$hire->id}")->assertInertia(fn ($p) => $p->has('pastPay.months', 0));
    $oct = $this->tax->monthlyTds($hire->fresh(), Carbon::parse('2026-10-01'));
    expect($oct['deducted_before'])->toBe(6000.0)->and($oct['missing_months'])->toBe(0)
        ->and($oct['months_left'])->toBe(9)
        ->and($oct['annual']['salary'])->toBe(1100000.0)               // Aug-Jun only: 11 months
        ->and($oct['tds'])->toBe(round((35000 - 6000) / 9, 2));

    // the employee sees them like any payslip, with no daily table and a PDF
    $slip = $hire->payslips()->whereDate('month', '2026-09-01')->sole();
    $this->actingAs($hire)->get("/payslip/{$slip->id}")->assertOk();
    $this->get("/payslip/{$slip->id}/pdf")->assertOk();
    $this->get('/payslip')->assertInertia(fn ($p) => $p->has('payslips', 2));

    // publishing the month leaves an entered payslip alone; unpublishing frees it
    $this->actingAs($this->admin)->post('/admin/payslips/publish', ['month' => '2026-09', 'user_ids' => [$hire->id]])
        ->assertSessionHas('error', fn ($m) => str_contains($m, 'left as they are'));
    expect($slip->fresh()->data['imported'])->toBeTrue();
    $this->delete("/admin/payslips/{$slip->id}");
    $this->post('/admin/payslips/publish', ['month' => '2026-09', 'user_ids' => [$hire->id]])->assertSessionHas('success');
    expect($hire->payslips()->whereDate('month', '2026-09-01')->sole()->data['imported'] ?? false)->toBeFalse();
});

it('never overwrites a generated payslip or accepts the current month when entering past pay', function () {
    ($this->publish)('2026-09');
    $generated = Payslip::sole();

    $row = fn (string $m) => ['month' => $m, 'gross' => 1, 'tax' => 0, 'other_deduction' => 0];
    $this->post("/admin/employees/{$this->employee->id}/past-payslips", ['rows' => [$row('2026-09')]])->assertSessionHas('error');
    expect($generated->fresh()->data['imported'] ?? false)->toBeFalse();

    $this->post("/admin/employees/{$this->employee->id}/past-payslips", ['rows' => [$row('2026-10')]])->assertSessionHasErrors('rows.0.month');
    $this->post("/admin/employees/{$this->employee->id}/past-payslips", ['rows' => [$row('2026-12')]])->assertSessionHasErrors('rows.0.month');
    $this->actingAs($this->employee)->post("/admin/employees/{$this->employee->id}/past-payslips", ['rows' => [$row('2026-08')]])->assertForbidden();
});

it('records leave already taken so balances are right', function () {
    $type = LeaveType::create(['name' => 'Casual', 'days_per_year' => 12]);
    $hire = User::factory()->create(['joining_date' => '2026-08-01']);

    // Sun 16 - Tue 18 Aug 2026 = 3 working days
    $this->actingAs($this->admin)->post("/admin/employees/{$hire->id}/past-leave", ['leave_type_id' => $type->id, 'start_date' => '2026-08-16', 'end_date' => '2026-08-18', 'reason' => 'Before the system'])->assertSessionHasNoErrors();
    $leave = $hire->leaveRequests()->sole();
    expect($leave->status)->toBe('approved')->and($leave->days)->toBe(3.0)->and($leave->review_note)->toBe('Recorded by admin');

    $this->post("/admin/employees/{$hire->id}/past-leave", ['leave_type_id' => $type->id, 'start_date' => '2026-08-17', 'end_date' => '2026-08-17'])->assertSessionHasErrors('start_date'); // overlap
    $this->post("/admin/employees/{$hire->id}/past-leave", ['leave_type_id' => $type->id, 'start_date' => '2026-08-21', 'end_date' => '2026-08-22'])->assertSessionHasErrors('start_date'); // Fri/Sat only

    $this->get("/admin/employees/{$hire->id}")->assertInertia(fn ($p) => $p->where('leaveBalances', fn ($b) => collect($b)->firstWhere('name', 'Casual')['used'] == 3));
    $this->actingAs($hire)->post("/admin/employees/{$hire->id}/past-leave", ['leave_type_id' => $type->id, 'start_date' => '2026-09-06', 'end_date' => '2026-09-06'])->assertForbidden();
});

it('tells admin to enter past pay after adding someone who joined earlier', function () {
    $this->actingAs($this->admin)->post('/admin/employees', [
        'name' => 'Aug Joiner', 'email' => 'aug@example.com', 'password' => 'secret-pass-1', 'role' => 'employee', 'gender' => 'female',
        'shift_start' => '09:00', 'shift_end' => '18:00', 'is_active' => true, 'joining_date' => '2026-08-01', 'basic' => 60000,
    ])->assertSessionHas('success', fn ($m) => str_contains($m, 'salary already paid'));

    $new = User::where('email', 'aug@example.com')->first();
    expect($new->salaryStructures()->sole()->effective_from->toDateString())->toBe('2026-08-01');
    $this->get("/admin/employees/{$new->id}")->assertInertia(fn ($p) => $p->has('pastPay.months', 2));
});

it('explains the gap between the even share and a catch-up month', function () {
    // 1.2M a year, nothing published for Jul-Sep: October carries their share
    $oct = $this->tax->monthlyTds($this->employee, Carbon::parse('2026-10-01'));
    expect($oct['even_share'])->toBe(3750.0)->and($oct['missing_months'])->toBe(3)->and($oct['calculated'])->toBe(5000.0);

    // once the missing months are entered as paid at the even share, October is back to it
    $this->actingAs($this->admin)->post("/admin/employees/{$this->employee->id}/past-payslips", ['rows' => [
        ['month' => '2026-07', 'gross' => 100000, 'tax' => 3750, 'other_deduction' => 0],
        ['month' => '2026-08', 'gross' => 100000, 'tax' => 3750, 'other_deduction' => 0],
        ['month' => '2026-09', 'gross' => 100000, 'tax' => 3750, 'other_deduction' => 0],
    ]]);
    $oct = $this->tax->monthlyTds($this->employee->fresh(), Carbon::parse('2026-10-01'));
    expect($oct['missing_months'])->toBe(0)->and($oct['calculated'])->toBe(3750.0);
});
