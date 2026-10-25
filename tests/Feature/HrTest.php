<?php

use App\Models\Facility;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\Reminder;
use App\Models\Setting;
use App\Models\User;
use App\Services\AdminCalendarService;
use App\Services\FacilityService;
use App\Services\LeaveService;
use App\Services\PayslipService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->travelTo(Carbon::parse('2026-10-14 10:00:00')); // a Wednesday; weekend = Fri/Sat
    $this->casual = LeaveType::create(['name' => 'Casual', 'days_per_year' => 5, 'is_paid' => true, 'requires_clearance' => false]);
    $this->employee = User::factory()->create(['role' => 'employee', 'joining_date' => '2026-01-01']);
    $this->admin = User::factory()->create(['role' => 'admin']);
});

it('keeps admin pages away from employees', function () {
    $this->actingAs($this->employee)->get('/admin/leave-requests')->assertForbidden();
    $this->actingAs($this->employee)->get('/admin/employees/create')->assertForbidden();
    $this->actingAs($this->admin)->get('/admin/leave-requests')->assertOk();
});

it('renders every employee page', function () {
    foreach (['/dashboard', '/attendance', '/leaves', '/payslip', '/my-profile', '/job', '/employees'] as $url) {
        $this->actingAs($this->employee)->get($url)->assertOk();
    }
});

it('flags a late check-in and early check-out', function () {
    $this->actingAs($this->employee);
    $this->travelTo(Carbon::parse('2026-10-14 09:30:00'));
    $this->post('/attendance/check-in')->assertRedirect();
    $this->post('/attendance/check-in')->assertSessionHas('error'); // already in

    $this->travelTo(Carbon::parse('2026-10-14 17:00:00'));
    $this->post('/attendance/check-out');

    $this->get('/dashboard')->assertInertia(fn ($page) => $page
        ->where('today.is_late', true)->where('today.late_minutes', 20)
        ->where('today.is_early_out', true)->where('today.early_minutes', 60));
});

it('does not flag an on-time day', function () {
    $this->employee->attendances()->create(['date' => '2026-10-14', 'check_in' => '2026-10-14 09:10:00', 'check_out' => '2026-10-14 18:05:00']);

    $this->actingAs($this->employee)->get('/dashboard')->assertInertia(fn ($page) => $page
        ->where('today.is_late', false)->where('today.is_early_out', false));
});

it('counts working days only and enforces the balance', function () {
    Holiday::create(['date' => '2026-10-19', 'name' => 'Test holiday']); // Monday
    // Sun 18 - Thu 22 : 5 weekdays minus Monday holiday = 4
    $this->actingAs($this->employee)->post('/leaves', [
        'leave_type_id' => $this->casual->id, 'start_date' => '2026-10-18', 'end_date' => '2026-10-22',
    ])->assertRedirect('/leaves');
    expect(LeaveRequest::first()->days)->toBe(4.0);

    // 1 day left; asking for 2 more fails, overlapping fails
    $this->post('/leaves', ['leave_type_id' => $this->casual->id, 'start_date' => '2026-10-25', 'end_date' => '2026-10-26'])
        ->assertSessionHasErrors('leave_type_id');
    $this->post('/leaves', ['leave_type_id' => $this->casual->id, 'start_date' => '2026-10-20', 'end_date' => '2026-10-20'])
        ->assertSessionHasErrors('start_date');
});

it('rejects leave made only of weekend days', function () {
    $this->actingAs($this->employee)->post('/leaves', [
        'leave_type_id' => $this->casual->id, 'start_date' => '2026-10-16', 'end_date' => '2026-10-17',
    ])->assertSessionHasErrors('start_date');
});

it('lets admin approve once and updates the balance', function () {
    $leave = LeaveRequest::create([
        'user_id' => $this->employee->id, 'leave_type_id' => $this->casual->id,
        'start_date' => '2026-10-20', 'end_date' => '2026-10-21', 'days' => 2,
    ]);

    $this->actingAs($this->employee)->patch("/admin/leave-requests/{$leave->id}", ['status' => 'approved'])->assertForbidden();
    $this->actingAs($this->admin)->patch("/admin/leave-requests/{$leave->id}", ['status' => 'approved'])->assertRedirect();
    $this->patch("/admin/leave-requests/{$leave->id}", ['status' => 'rejected'])->assertStatus(409);

    $this->actingAs($this->employee)->get('/leaves')->assertInertia(fn ($page) => $page
        ->where('balances.0.used', 2)->where('balances.0.left', 3));
});

it('builds a payslip with daily breakdown', function () {
    $this->employee->salaryStructures()->create([
        'effective_from' => '2026-01-01', 'basic' => 25000, 'house_rent' => 5000, 'medical' => 0,
        'transport' => 0, 'other_allowance' => 0, 'tax' => 1000, 'other_deduction' => 0,
    ]);
    // Sep 2026 has 30 days, gross 30000 -> 1000/day. Present on weekdays except one absence is simulated by no record.
    $this->employee->attendances()->create(['date' => '2026-09-01', 'check_in' => '2026-09-01 09:00:00', 'check_out' => '2026-09-01 18:00:00']);

    $payslip = app(PayslipService::class)->build($this->employee, Carbon::parse('2026-09-01'));

    expect($payslip['per_day'])->toBe(1000.0)
        ->and($payslip['days'])->toHaveCount(30)
        ->and($payslip['days'][0]['status'])->toBe('present')
        ->and($payslip['totals']['absent_days'])->toBeGreaterThan(0)
        ->and($payslip['totals']['net'])->toBe(round($payslip['totals']['earned'] - 1000, 2));
});

it('accepts device punches only with the right key', function () {
    config(['hr.device_key' => 'secret']);
    $this->employee->update(['employee_code' => 'E-7']);
    $punch = ['employee_code' => 'E-7', 'timestamp' => '2026-10-14 09:05:00', 'type' => 'in'];

    $this->postJson('/api/device/attendance', $punch)->assertUnauthorized();
    $this->postJson('/api/device/attendance', $punch, ['X-Device-Key' => 'secret'])->assertOk();
    $this->postJson('/api/device/attendance', [...$punch, 'timestamp' => '2026-10-14 18:01:00', 'type' => 'out'], ['X-Device-Key' => 'secret'])->assertOk();

    $entry = $this->employee->attendances()->first();
    expect($entry->source)->toBe('device')->and($entry->check_out)->not->toBeNull();
});

it('lets admin create an employee who can log in', function () {
    $this->actingAs($this->admin)->post('/admin/employees', [
        'name' => 'New Hire', 'email' => 'new@example.com', 'password' => 'secret-pass-1', 'role' => 'employee',
        'shift_start' => '09:00', 'shift_end' => '18:00', 'is_active' => true,
    ])->assertRedirect();

    expect(User::where('email', 'new@example.com')->first()->email_verified_at)->not->toBeNull();
});

it('publishes a payslip snapshot that only its owner and admin can open', function () {
    $this->employee->salaryStructures()->create([
        'effective_from' => '2026-01-01', 'basic' => 25000, 'house_rent' => 5000, 'medical' => 0,
        'transport' => 0, 'other_allowance' => 0, 'tax' => 1000, 'other_deduction' => 0,
    ]);

    $this->actingAs($this->employee)->post('/admin/payslips/publish', ['month' => '2026-09'])->assertForbidden();
    $this->actingAs($this->employee)->get('/payslip')->assertInertia(fn ($p) => $p
        ->where('current.gross', 30000)->where('current.net', 29000)->has('payslips', 0));

    $this->actingAs($this->admin)->post('/admin/payslips/publish', ['month' => '2026-09'])->assertSessionHas('success');
    $this->post('/admin/payslips/publish', ['month' => '2026-09'])->assertSessionHas('success'); // regenerate, no duplicate
    $slip = $this->employee->payslips()->sole();

    $this->actingAs($this->employee)->get('/payslip')->assertInertia(fn ($p) => $p->has('payslips', 1));
    $this->get("/payslip/{$slip->id}")->assertOk();
    $this->get("/payslip/{$slip->id}/pdf")->assertOk()->assertDownload('payslip-2026-09.pdf');

    $other = User::factory()->create();
    $this->actingAs($other)->get("/payslip/{$slip->id}")->assertForbidden();
    $this->get("/payslip/{$slip->id}/pdf")->assertForbidden();

    $this->actingAs($this->admin)->delete("/admin/payslips/{$slip->id}")->assertRedirect();
    expect($this->employee->payslips()->count())->toBe(0);
});

it('stores challan copies privately and serves them only to the owner and admin', function () {
    Storage::fake();
    $file = UploadedFile::fake()->create('challan.pdf', 100, 'application/pdf');

    $this->actingAs($this->employee)->post('/admin/challans', ['user_id' => $this->employee->id, 'title' => 'Tax', 'file' => $file])->assertForbidden();
    $this->actingAs($this->admin)->post('/admin/challans', ['user_id' => $this->employee->id, 'title' => 'Tax', 'month' => '2026-09', 'file' => $file])->assertSessionHasNoErrors();

    $challan = $this->employee->challans()->sole();
    Storage::assertExists($challan->path);

    $this->actingAs($this->employee)->get('/payslip')->assertInertia(fn ($p) => $p->has('challans', 1));
    $this->get("/challans/{$challan->id}")->assertOk()->assertDownload('challan.pdf');
    $this->actingAs(User::factory()->create())->get("/challans/{$challan->id}")->assertForbidden();

    $this->actingAs($this->admin)->post('/admin/challans', ['user_id' => $this->employee->id, 'title' => 'x', 'file' => UploadedFile::fake()->create('a.exe', 10)])
        ->assertSessionHasErrors('file');
});

it('enforces per-quarter caps, allowing exceptions only when the type permits them', function () {
    $capped = LeaveType::create(['name' => 'Capped', 'days_per_year' => 12, 'period_cap_days' => 2, 'period_cap_unit' => 'quarter', 'requires_clearance' => false]);
    $flexible = LeaveType::create(['name' => 'Flexible', 'days_per_year' => 12, 'period_cap_days' => 2, 'period_cap_unit' => 'quarter', 'cap_exception_allowed' => true, 'requires_clearance' => false]);
    $this->actingAs($this->employee);

    // Sun 18 - Wed 21 Oct = 4 working days in Q4, cap is 2
    $this->post('/leaves', ['leave_type_id' => $capped->id, 'start_date' => '2026-10-18', 'end_date' => '2026-10-21'])->assertSessionHasErrors('leave_type_id');

    $this->post('/leaves', ['leave_type_id' => $flexible->id, 'start_date' => '2026-10-18', 'end_date' => '2026-10-21'])->assertSessionHasNoErrors();
    expect(LeaveRequest::sole()->exceeds_cap)->toBeTrue();
});

it('requires a medical document and team lead clearance when the type says so', function () {
    $sick = LeaveType::create(['name' => 'Sick', 'days_per_year' => 14, 'medical_after_days' => 3, 'requires_clearance' => true]);
    $this->actingAs($this->employee);
    $three = ['leave_type_id' => $sick->id, 'start_date' => '2026-10-18', 'end_date' => '2026-10-20']; // Sun-Tue

    $this->post('/leaves', $three)->assertSessionHasErrors('lead_cleared');
    $this->post('/leaves', [...$three, 'lead_cleared' => true])->assertSessionHasErrors('document');

    Storage::fake();
    $this->post('/leaves', [...$three, 'lead_cleared' => true, 'document' => UploadedFile::fake()->create('note.pdf', 50, 'application/pdf')])
        ->assertSessionHasNoErrors();
    $leave = LeaveRequest::sole();
    $this->get("/leaves/{$leave->id}/document")->assertOk();
    $this->actingAs(User::factory()->create())->get("/leaves/{$leave->id}/document")->assertForbidden();

    // fewer days than the threshold needs no document
    $this->actingAs($this->employee)->post('/leaves', ['leave_type_id' => $sick->id, 'start_date' => '2026-11-01', 'end_date' => '2026-11-02', 'lead_cleared' => true])
        ->assertSessionHasNoErrors();
});

it('turns days beyond the balance into unpaid days when the type allows it, and supports unlimited types', function () {
    $type = LeaveType::create(['name' => 'Overflow', 'days_per_year' => 2, 'overflow_unpaid' => true, 'requires_clearance' => false]);
    $unlimited = LeaveType::create(['name' => 'Additional', 'days_per_year' => null, 'is_paid' => false, 'requires_clearance' => false]);
    $this->actingAs($this->employee);

    $this->post('/leaves', ['leave_type_id' => $type->id, 'start_date' => '2026-10-18', 'end_date' => '2026-10-21'])->assertSessionHasNoErrors(); // 4 days, 2 left
    $leave = LeaveRequest::sole();
    expect($leave->days)->toBe(4.0)->and($leave->unpaid_days)->toBe(2.0);

    $this->post('/leaves', ['leave_type_id' => $unlimited->id, 'start_date' => '2026-11-01', 'end_date' => '2026-11-05'])->assertSessionHasNoErrors();

    $this->get('/leaves')->assertInertia(fn ($p) => $p->where('balances.2.total', null)->where('balances.2.left', null));
});

it('lets admin manage leave types dynamically and hides inactive ones from employees', function () {
    $this->actingAs($this->employee)->post('/admin/leave-types', ['name' => 'X'])->assertForbidden();

    $this->actingAs($this->admin)->post('/admin/leave-types', [
        'name' => 'Study Leave', 'days_per_year' => 5, 'is_paid' => true, 'cap_exception_allowed' => false,
        'overflow_unpaid' => false, 'requires_clearance' => true, 'is_active' => true,
    ])->assertSessionHasNoErrors();
    $type = LeaveType::where('name', 'Study Leave')->sole();

    // a cap needs both the days and the period
    $this->patch("/admin/leave-types/{$type->id}", [
        'name' => 'Study Leave', 'is_paid' => true, 'cap_exception_allowed' => false, 'overflow_unpaid' => false,
        'requires_clearance' => true, 'is_active' => true, 'period_cap_days' => 2,
    ])->assertSessionHasErrors('period_cap_unit');

    $this->patch("/admin/leave-types/{$type->id}", [
        'name' => 'Study Leave', 'is_paid' => true, 'cap_exception_allowed' => false, 'overflow_unpaid' => false,
        'requires_clearance' => true, 'is_active' => false,
    ])->assertSessionHasNoErrors();

    $this->actingAs($this->employee)->get('/leaves')->assertInertia(fn ($p) => $p->where('balances', fn ($b) => collect($b)->pluck('name')->doesntContain('Study Leave')));

    $this->actingAs($this->admin)->delete("/admin/leave-types/{$type->id}");
    expect(LeaveType::where('name', 'Study Leave')->exists())->toBeFalse();

    $used = $this->casual;
    LeaveRequest::create(['user_id' => $this->employee->id, 'leave_type_id' => $used->id, 'start_date' => '2026-10-20', 'end_date' => '2026-10-20', 'days' => 1]);
    $this->delete("/admin/leave-types/{$used->id}")->assertSessionHas('error');
    expect(LeaveType::find($used->id))->not->toBeNull();
});

it('pays unpaid overflow leave days as absences in the payslip', function () {
    $type = LeaveType::create(['name' => 'Overflow', 'days_per_year' => 1, 'is_paid' => true, 'overflow_unpaid' => true, 'requires_clearance' => false]);
    $this->employee->salaryStructures()->create([
        'effective_from' => '2026-01-01', 'basic' => 30000, 'house_rent' => 0, 'medical' => 0, 'transport' => 0, 'other_allowance' => 0, 'tax' => 0, 'other_deduction' => 0,
    ]);
    // Sun 6 - Mon 7 Sep 2026: 2 working days, 1 paid + 1 unpaid
    LeaveRequest::create([
        'user_id' => $this->employee->id, 'leave_type_id' => $type->id, 'start_date' => '2026-09-06', 'end_date' => '2026-09-07',
        'days' => 2, 'unpaid_days' => 1, 'status' => 'approved',
    ]);

    $days = collect(app(PayslipService::class)->build($this->employee, Carbon::parse('2026-09-01'))['days'])->keyBy('date');

    expect($days['2026-09-06']['amount'])->toBe(1000.0)->and($days['2026-09-07']['amount'])->toBe(0.0);
});

it('counts lunches from who is actually working', function () {
    $lunch = Facility::create(['name' => 'Lunch', 'kind' => 'daily', 'group_size' => 1, 'leave_reduces' => true]);
    $svc = app(FacilityService::class);

    // 2 employees (employee + admin), nobody on leave: 2 lunches on Wed 14 Oct
    expect($svc->dailyOverview($lunch, Carbon::parse('2026-10-14'))['day']['units'])->toBe(2);

    // one goes on approved leave: 1 lunch needed
    LeaveRequest::create(['user_id' => $this->employee->id, 'leave_type_id' => $this->casual->id, 'start_date' => '2026-10-14', 'end_date' => '2026-10-14', 'days' => 1, 'status' => 'approved']);
    $day = $svc->dailyOverview($lunch, Carbon::parse('2026-10-14'))['day'];
    expect($day['units'])->toBe(1)->and($day['on_leave'][0]['name'])->toBe($this->employee->name);

    // weekly off day (Friday) needs none; pending leave only lowers the minimum
    expect($svc->dailyOverview($lunch, Carbon::parse('2026-10-16'))['day']['units'])->toBe(0);
    LeaveRequest::create(['user_id' => $this->admin->id, 'leave_type_id' => $this->casual->id, 'start_date' => '2026-10-15', 'end_date' => '2026-10-15', 'days' => 1, 'status' => 'pending']);
    $thu = $svc->dailyOverview($lunch, Carbon::parse('2026-10-15'))['day'];
    expect($thu['units'])->toBe(2)->and($thu['min_units'])->toBe(1);

    // public holiday needs none
    Holiday::create(['date' => '2026-10-15', 'name' => 'Test holiday']);
    expect($svc->dailyOverview($lunch, Carbon::parse('2026-10-15'))['day']['units'])->toBe(0);
});

it('shares monthly units between employees, e.g. one Claude seat per two people', function () {
    User::factory()->count(3)->create(['joining_date' => '2026-01-01']); // 5 people in total
    $claude = Facility::create(['name' => 'Claude', 'kind' => 'monthly', 'group_size' => 2, 'leave_reduces' => false, 'unit_cost' => 20]);
    $svc = app(FacilityService::class);

    $m = $svc->monthlyOverview($claude, Carbon::parse('2026-10-01'));
    expect($m['units'])->toBe(3)->and($m['cost'])->toBe(60.0)->and($m['groups'])->toHaveCount(3)->and($m['groups'][2]['members'])->toHaveCount(1);

    // opting someone out frees a seat when it makes an even number
    $claude->excluded()->attach($this->admin->id);
    expect($svc->monthlyOverview($claude, Carbon::parse('2026-10-01'))['units'])->toBe(2);
});

it('skips people on leave for the whole month only when the monthly facility says so', function () {
    $f = Facility::create(['name' => 'Seat', 'kind' => 'monthly', 'group_size' => 1, 'leave_reduces' => true]);
    $svc = app(FacilityService::class);
    // Oct 2026 working days: Sun-Thu; on leave for all of them
    LeaveRequest::create(['user_id' => $this->employee->id, 'leave_type_id' => $this->casual->id, 'start_date' => '2026-10-01', 'end_date' => '2026-10-31', 'days' => 22, 'status' => 'approved']);

    $m = $svc->monthlyOverview($f, Carbon::parse('2026-10-01'));
    expect($m['units'])->toBe(1)->and($m['away_all_month'])->toHaveCount(1);
});

it('lets only admin manage facilities and shows enrolled ones on the employee job page', function () {
    $payload = ['name' => 'Gym', 'kind' => 'monthly', 'group_size' => 1, 'leave_reduces' => false, 'color' => 'rose', 'is_active' => true];

    $this->actingAs($this->employee)->get('/admin/facilities')->assertForbidden();
    $this->post('/admin/facilities', $payload)->assertForbidden();

    $this->actingAs($this->admin)->post('/admin/facilities', $payload)->assertSessionHasNoErrors();
    $gym = Facility::where('name', 'Gym')->sole();
    $this->get('/admin/facilities?facility='.$gym->id)->assertOk()->assertInertia(fn ($p) => $p->where('selectedId', $gym->id)->has('members', 2));
    $this->post('/admin/facilities', [...$payload, 'group_size' => 0])->assertSessionHasErrors(['name', 'group_size']);

    $this->actingAs($this->employee)->get('/job')->assertInertia(fn ($p) => $p->where('perks', fn ($x) => collect($x)->pluck('name')->contains('Gym')));

    $this->actingAs($this->admin)->put("/admin/facilities/{$gym->id}/members/{$this->employee->id}", ['enrolled' => false])->assertRedirect();
    $this->actingAs($this->employee)->get('/job')->assertInertia(fn ($p) => $p->where('perks', fn ($x) => collect($x)->pluck('name')->doesntContain('Gym')));
});

it('packs five people into 2 + 2 + 1 and lets admin lock chosen pairs', function () {
    $people = User::factory()->count(3)->create(['joining_date' => '2026-01-01']); // + employee + admin = 5
    $seat = Facility::create(['name' => 'Claude', 'kind' => 'monthly', 'group_size' => 2, 'leave_reduces' => false]);
    $svc = app(FacilityService::class);

    $board = $svc->board($seat);
    expect($board['sizes'])->toBe([2, 2, 1])->and($board['units'])->toBe(3);

    $this->actingAs($this->employee)->post("/admin/facilities/{$seat->id}/groups", ['user_ids' => [$this->employee->id, $this->admin->id]])->assertForbidden();

    // lock employee + first extra person as a pair, in a chosen colour
    $this->actingAs($this->admin)->post("/admin/facilities/{$seat->id}/groups", ['user_ids' => [$this->employee->id, $people[0]->id], 'color' => 'mint'])->assertSessionHasNoErrors();
    $group = $seat->groups()->sole();
    expect($group->color)->toBe('mint');

    // 3 people left unpaired -> one suggested pair + one solo; still 3 units, locked pair is first
    $board = $svc->board($seat);
    expect($board['sizes'])->toBe([2, 2, 1])->and($board['groups'][0]['auto'])->toBeFalse()->and($board['groups'][0]['color'])->toBe('mint');

    // too many people, or someone already paired, is rejected
    $this->post("/admin/facilities/{$seat->id}/groups", ['user_ids' => [$people[1]->id, $people[2]->id, $this->admin->id]])->assertSessionHasErrors('user_ids');
    $this->post("/admin/facilities/{$seat->id}/groups", ['user_ids' => [$people[0]->id, $people[1]->id]])->assertSessionHasErrors('user_ids');

    // lock the rest automatically, then edit one pair and unpair another
    $this->post("/admin/facilities/{$seat->id}/groups/auto")->assertSessionHas('success');
    expect($seat->groups()->count())->toBe(3);
    $this->patch("/admin/facilities/{$seat->id}/groups/{$group->id}", ['user_ids' => [$this->employee->id], 'color' => 'rose'])->assertSessionHasNoErrors();
    expect($group->fresh()->color)->toBe('rose')->and($group->users()->count())->toBe(1);
    $this->delete("/admin/facilities/{$seat->id}/groups/{$group->id}")->assertRedirect();

    // opting someone out removes them from their pair
    $other = $seat->groups()->first();
    $member = $other->users()->first();
    $this->put("/admin/facilities/{$seat->id}/members/{$member->id}", ['enrolled' => false]);
    expect($other->users()->where('users.id', $member->id)->exists())->toBeFalse();
});

it('counts a locked pair as one unit while any member is working', function () {
    $other = User::factory()->create(['joining_date' => '2026-01-01']);
    $f = Facility::create(['name' => 'Lunch box', 'kind' => 'daily', 'group_size' => 2, 'leave_reduces' => true]);
    $group = $f->groups()->create(['color' => 'sky']);
    $group->users()->attach([$this->employee->id => ['facility_id' => $f->id], $this->admin->id => ['facility_id' => $f->id]]);
    $svc = app(FacilityService::class);
    $wed = Carbon::parse('2026-10-14');

    // pair (employee+admin) + 1 unpaired person = 2 units
    expect($svc->dailyOverview($f, $wed)['day']['units'])->toBe(2);

    // one of the pair away: still 1 unit for the pair + 1 for the other = 2
    LeaveRequest::create(['user_id' => $this->employee->id, 'leave_type_id' => $this->casual->id, 'start_date' => '2026-10-14', 'end_date' => '2026-10-14', 'days' => 1, 'status' => 'approved']);
    expect($svc->dailyOverview($f, $wed)['day']['units'])->toBe(2);

    // both of the pair away: only the unpaired person remains = 1 unit
    LeaveRequest::create(['user_id' => $this->admin->id, 'leave_type_id' => $this->casual->id, 'start_date' => '2026-10-14', 'end_date' => '2026-10-14', 'days' => 1, 'status' => 'approved']);
    expect($svc->dailyOverview($f, $wed)['day']['units'])->toBe(1)->and($other->exists)->toBeTrue();
});

it('breaks monthly lunch totals and cost down per employee', function () {
    $lunch = Facility::create(['name' => 'Lunch', 'kind' => 'daily', 'group_size' => 1, 'leave_reduces' => true, 'unit_cost' => 100]);
    // Sep 2026 working days = Sun-Thu = 22. Employee on approved leave for 2 of them (Sun 6, Mon 7)
    LeaveRequest::create(['user_id' => $this->employee->id, 'leave_type_id' => $this->casual->id, 'start_date' => '2026-09-06', 'end_date' => '2026-09-07', 'days' => 2, 'status' => 'approved']);
    // pending leave must not reduce the history
    LeaveRequest::create(['user_id' => $this->employee->id, 'leave_type_id' => $this->casual->id, 'start_date' => '2026-09-08', 'end_date' => '2026-09-08', 'days' => 1, 'status' => 'pending']);

    $history = collect(app(FacilityService::class)->dailyOverview($lunch, Carbon::parse('2026-10-14'))['history']);
    $sep = $history->firstWhere('month', '2026-09');
    $emp = collect($sep['people'])->firstWhere('id', $this->employee->id);
    $adm = collect($sep['people'])->firstWhere('id', $this->admin->id);

    expect($history)->toHaveCount(12)->and($history->first()['month'])->toBe('2026-10')->and($history->first()['in_progress'])->toBeTrue()
        ->and($adm['meals'])->toBe(22)->and($emp['meals'])->toBe(20)->and($emp['leave_days'])->toBe(2)->and($emp['cost'])->toBe(2000.0)
        ->and($sep['units'])->toBe(42)->and($sep['cost'])->toBe(4200.0);
});

it('lets admin choose the weekly off days and applies them everywhere', function () {
    // default Fri/Sat: Sun 18 Oct 2026 is a working day
    $svc = fn () => app(LeaveService::class);
    expect($svc()->workingDays(Carbon::parse('2026-10-16'), Carbon::parse('2026-10-18')))->toBe(1);

    $this->actingAs($this->employee)->put('/admin/settings/weekend', ['days' => [6, 7]])->assertForbidden();
    $this->actingAs($this->admin)->put('/admin/settings/weekend', ['days' => [6, 7]])->assertSessionHasNoErrors();
    expect(Setting::weekendDays())->toBe([6, 7]);

    // now Sat/Sun are off and Fri is a working day: Fri 16, Sat 17, Sun 18 -> 1 (the Friday)
    expect($svc()->workingDays(Carbon::parse('2026-10-16'), Carbon::parse('2026-10-18')))->toBe(1);
    expect($svc()->workingDays(Carbon::parse('2026-10-15'), Carbon::parse('2026-10-16')))->toBe(2);

    $this->actingAs($this->employee)->get('/dashboard')->assertInertia(fn ($p) => $p->where('calendar.weekend_days', [6, 7]));

    $this->actingAs($this->admin)->put('/admin/settings/weekend', ['days' => [8]])->assertSessionHasErrors('days.0');
    $this->put('/admin/settings/weekend', ['days' => [5, 5]])->assertSessionHasErrors('days.0');
    $this->put('/admin/settings/weekend', ['days' => [1, 2, 3, 4, 5, 6, 7]])->assertSessionHasErrors('days');
    $this->put('/admin/settings/weekend', ['days' => []])->assertSessionHasNoErrors(); // seven-day office
    expect(Setting::weekendDays())->toBe([]);
});

it('feeds the admin calendar with leave, lunch, holidays, reminders and people events', function () {
    Facility::create(['name' => 'Lunch', 'kind' => 'daily', 'group_size' => 1, 'leave_reduces' => true, 'color' => 'amber']);
    $this->employee->update(['date_of_birth' => '1995-10-20', 'joining_date' => '2024-10-22']);
    LeaveRequest::create(['user_id' => $this->employee->id, 'leave_type_id' => $this->casual->id, 'start_date' => '2026-10-19', 'end_date' => '2026-10-20', 'days' => 2, 'status' => 'approved']);
    LeaveRequest::create(['user_id' => $this->admin->id, 'leave_type_id' => $this->casual->id, 'start_date' => '2026-10-20', 'end_date' => '2026-10-20', 'days' => 1, 'status' => 'pending']);
    Holiday::create(['date' => '2026-10-21', 'name' => 'Test holiday']);

    $this->actingAs($this->employee)->get('/admin/dashboard')->assertForbidden();

    $this->actingAs($this->admin)->get('/admin/dashboard?month=2026-10')->assertOk()->assertInertia(function ($page) {
        $days = collect($page->toArray()['props']['calendar']['days'])->keyBy('date');

        expect($days['2026-10-19']['leaves'])->toHaveCount(1)
            ->and($days['2026-10-19']['lunch'][0]['units'])->toBe(1)                       // 2 people, 1 on leave
            ->and($days['2026-10-20']['leaves'])->toHaveCount(2)
            ->and($days['2026-10-20']['leaves'][0]['status'])->toBe('approved')            // approved listed before pending
            ->and($days['2026-10-20']['events'][0]['type'])->toBe('birthday')
            ->and($days['2026-10-21']['holiday']['name'])->toBe('Test holiday')
            ->and($days['2026-10-21']['lunch'][0]['units'])->toBe(0)                       // holiday: no lunch
            ->and($days['2026-10-22']['events'][0])->toMatchArray(['type' => 'anniversary', 'years' => 2])
            ->and($days['2026-10-16']['weekend'])->toBeTrue();
    });
});

it('manages reminders and resolves payslip reminders automatically', function () {
    $this->employee->salaryStructures()->create(['effective_from' => '2026-01-01', 'basic' => 30000]);
    $month = fn () => collect(app(AdminCalendarService::class)->month(Carbon::parse('2026-10-01'), false)['days'])->keyBy('date');

    $this->actingAs($this->employee)->post('/admin/reminders', ['date' => '2026-10-05', 'title' => 'x', 'kind' => 'general', 'recurrence' => 'none'])->assertForbidden();

    $this->actingAs($this->admin)->post('/admin/reminders', ['date' => '2026-10-05', 'title' => 'Publish payslips', 'kind' => 'payslip', 'recurrence' => 'monthly'])->assertSessionHasNoErrors();
    $this->post('/admin/reminders', ['date' => '2026-10-08', 'title' => 'Order cake', 'kind' => 'general', 'recurrence' => 'none']);
    $this->post('/admin/reminders', ['date' => '2026-10-08', 'title' => 'bad', 'kind' => 'nope', 'recurrence' => 'none'])->assertSessionHasErrors('kind');

    // payslip reminder: recurs monthly, targets the previous month, not done until payslips are published
    $r = $month()['2026-10-05']['reminders'][0];
    expect($r['payslip_month'])->toBe('2026-09')->and($r['done'])->toBeFalse()->and($r['link'])->toBe('/admin/payslips?month=2026-09');
    expect(collect(app(AdminCalendarService::class)->month(Carbon::parse('2026-12-01'), false)['days'])->keyBy('date')['2026-12-05']['reminders'])->toHaveCount(1);
    expect(collect(app(AdminCalendarService::class)->month(Carbon::parse('2026-08-01'), false)['days'])->keyBy('date')['2026-08-05']['reminders'])->toBeEmpty();

    $this->post('/admin/payslips/publish', ['month' => '2026-09']);
    expect($month()['2026-10-05']['reminders'][0]['done'])->toBeTrue();

    // one-off general reminder can be ticked off; payslip ones cannot be toggled by hand
    $cake = Reminder::where('title', 'Order cake')->sole();
    $this->patch("/admin/reminders/{$cake->id}/toggle")->assertRedirect();
    expect($month()['2026-10-08']['reminders'][0]['done'])->toBeTrue();
    $this->patch('/admin/reminders/'.Reminder::where('kind', 'payslip')->value('id').'/toggle')->assertStatus(422);

    $this->delete("/admin/reminders/{$cake->id}")->assertRedirect();
    expect(Reminder::count())->toBe(1);
});

it('summarises today for the admin dashboard', function () {
    $this->employee->attendances()->create(['date' => '2026-10-14', 'check_in' => '2026-10-14 09:40:00']);
    LeaveRequest::create(['user_id' => $this->admin->id, 'leave_type_id' => $this->casual->id, 'start_date' => '2026-10-14', 'end_date' => '2026-10-14', 'days' => 1, 'status' => 'pending']);

    $this->actingAs($this->admin)->get('/admin/dashboard')->assertInertia(fn ($page) => $page
        ->where('pulse.employees', 2)->where('pulse.present', 1)->where('pulse.absent', 1)
        ->where('pulse.late.0.minutes', 30)->where('pulse.pending_leave', 1)
        ->where('pulse.attention.pending_leave.0.name', $this->admin->name)
        ->has('pulse.attention.no_salary', 2)->has('upcoming'));
});

it('opens the admin payslips page with and without a month', function () {
    $this->actingAs($this->admin)->get('/admin/payslips')->assertOk()->assertInertia(fn ($p) => $p->where('month', '2026-10'));
    $this->get('/admin/payslips?month=2026-08')->assertOk()->assertInertia(fn ($p) => $p->where('month', '2026-08'));
    $this->get('/admin/payslips?month=garbage')->assertOk()->assertInertia(fn ($p) => $p->where('month', '2026-10'));
    $this->get('/admin/facilities')->assertOk();
    $this->get('/admin/facilities?month=2026-08&date=2026-08-03')->assertOk();
});

it('pro-rates the yearly leave from the joining date', function () {
    $svc = app(LeaveService::class);
    $type = LeaveType::create(['name' => 'Casual 12', 'days_per_year' => 12, 'requires_clearance' => false]);
    $total = fn (?string $joined, ?LeaveType $t = null) => $svc->entitlement(User::factory()->create(['joining_date' => $joined]), $t ?? $type, 2026)['total'];

    expect($total('2026-01-01'))->toBe(12)          // whole year
        ->and($total('2025-06-15'))->toBe(12)       // joined in an earlier year
        ->and($total(null))->toBe(12)               // no joining date known
        ->and($total('2026-07-01'))->toBe(6)        // 184 of 365 days
        ->and($total('2026-10-01'))->toBe(3)        // 92 of 365 days
        ->and($total('2027-02-01'))->toBe(0);       // not joined yet

    $type->update(['proration_rounding' => 'up']);
    expect($total('2026-07-01'))->toBe(7);
    $type->update(['proration_rounding' => 'down']);
    expect($total('2026-07-01'))->toBe(6);
    $type->update(['prorate_on_joining' => false]);
    expect($total('2026-10-01'))->toBe(12);

    $unlimited = LeaveType::create(['name' => 'Additional', 'days_per_year' => null]);
    expect($svc->entitlement(User::factory()->create(['joining_date' => '2026-10-01']), $unlimited, 2026)['total'])->toBeNull();
});

it('limits the pro-rated total by the cap policy', function () {
    $svc = app(LeaveService::class);
    // 12 a year but only 1 per quarter: a July joiner has two quarters left, so 2 days at most
    $type = LeaveType::create(['name' => 'Tight', 'days_per_year' => 12, 'period_cap_days' => 1, 'period_cap_unit' => 'quarter', 'requires_clearance' => false]);
    $july = User::factory()->create(['joining_date' => '2026-07-01']);

    expect($svc->entitlement($july, $type, 2026)['total'])->toBe(2);

    // the casual policy from the brief: 12 a year, 4 per quarter. August-16 joiner: 138/365 x 12 = 4.5 -> 5; room = 2 (Q3) + 4 (Q4)
    $casual = LeaveType::create(['name' => 'Casual Policy', 'days_per_year' => 12, 'period_cap_days' => 4, 'period_cap_unit' => 'quarter', 'requires_clearance' => false]);
    $aug = User::factory()->create(['joining_date' => '2026-08-16']);
    $e = $svc->entitlement($aug, $casual, 2026);
    expect($e['total'])->toBe(5)->and($e['prorated'])->toBeTrue()->and($e['note'])->toContain('5 of 12')
        ->and($svc->periodCap($aug, $casual, '2026-Q3'))->toBe(2)   // joined halfway through Q3
        ->and($svc->periodCap($aug, $casual, '2026-Q4'))->toBe(4)
        ->and($svc->periodCap($aug, $casual, '2026-Q2'))->toBe(0);  // nothing before the joining date
});

it('applies the scaled cap and pro-rated balance when a new joiner asks for leave', function () {
    $casual = LeaveType::create(['name' => 'Casual Policy', 'days_per_year' => 12, 'period_cap_days' => 4, 'period_cap_unit' => 'quarter', 'requires_clearance' => false]);
    $joiner = User::factory()->create(['joining_date' => '2026-08-16']);
    $this->actingAs($joiner);

    // Sun 20 - Tue 22 Sep = 3 working days, but only 2 are allowed in the quarter they joined
    $this->post('/leaves', ['leave_type_id' => $casual->id, 'start_date' => '2026-09-20', 'end_date' => '2026-09-22'])->assertSessionHasErrors('leave_type_id');
    $this->post('/leaves', ['leave_type_id' => $casual->id, 'start_date' => '2026-09-20', 'end_date' => '2026-09-21'])->assertSessionHasNoErrors();

    $this->get('/leaves')->assertInertia(fn ($p) => $p
        ->where('balances', fn ($b) => collect($b)->firstWhere('name', 'Casual Policy')['total'] === 5 && collect($b)->firstWhere('name', 'Casual Policy')['full_total'] === 12
            && collect($b)->firstWhere('name', 'Casual Policy')['prorated'] === true && collect($b)->firstWhere('name', 'Casual Policy')['left'] === 5));

    // 5 pro-rated days in total: 2 used, so 4 more in Q4 is over the 3 left
    $this->post('/leaves', ['leave_type_id' => $casual->id, 'start_date' => '2026-10-18', 'end_date' => '2026-10-21'])->assertSessionHasErrors('leave_type_id');
    $this->post('/leaves', ['leave_type_id' => $casual->id, 'start_date' => '2026-10-18', 'end_date' => '2026-10-20'])->assertSessionHasNoErrors();
});

it('shows admin each employee\'s leave entitlement on their page', function () {
    $casual = LeaveType::create(['name' => 'Casual Policy', 'days_per_year' => 12, 'requires_clearance' => false]);
    $joiner = User::factory()->create(['joining_date' => '2026-07-01']);

    $this->actingAs($this->admin)->get("/admin/employees/{$joiner->id}")->assertOk()->assertInertia(fn ($p) => $p
        ->where('leaveYear', 2026)
        ->where('leaveBalances', fn ($b) => collect($b)->firstWhere('name', 'Casual Policy')['total'] === 6));

    $this->post('/admin/leave-types', [
        'name' => 'Study', 'days_per_year' => 6, 'is_paid' => true, 'cap_exception_allowed' => false, 'overflow_unpaid' => false,
        'requires_clearance' => true, 'is_active' => true, 'prorate_on_joining' => false, 'proration_rounding' => 'up',
    ])->assertSessionHasNoErrors();
    expect(LeaveType::where('name', 'Study')->first())->prorate_on_joining->toBeFalse()->proration_rounding->toBe('up');
    $this->post('/admin/leave-types', ['name' => 'Bad', 'is_paid' => true, 'cap_exception_allowed' => false, 'overflow_unpaid' => false, 'requires_clearance' => true, 'is_active' => true, 'proration_rounding' => 'sideways'])->assertSessionHasErrors('proration_rounding');
});
