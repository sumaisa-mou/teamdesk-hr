<?php

namespace Database\Seeders;

use App\Models\LeaveType;
use Illuminate\Database\Seeder;

/** Starting point based on the company holiday & absence policy; admin edits these under Admin > Leave Types. */
class LeaveTypeSeeder extends Seeder
{
    public function run(): void
    {
        LeaveType::where('name', 'Unpaid Leave')->whereDoesntHave('requests')->update(['name' => 'Additional Leave']);
        LeaveType::where('name', 'Annual Leave')->whereDoesntHave('requests')->delete();

        LeaveType::updateOrCreate(['name' => 'Casual Leave'], [
            'days_per_year' => 12, 'is_paid' => true, 'period_cap_days' => 4, 'period_cap_unit' => 'quarter',
            'cap_exception_allowed' => true, 'overflow_unpaid' => false, 'requires_clearance' => true,
            'description' => '12 paid days per calendar year, capped at 4 per quarter. Exceptions are approved case by case.',
        ]);

        LeaveType::updateOrCreate(['name' => 'Sick Leave'], [
            'days_per_year' => 14, 'is_paid' => true, 'period_cap_days' => 8, 'period_cap_unit' => 'half_year',
            'cap_exception_allowed' => false, 'medical_after_days' => 3, 'overflow_unpaid' => false, 'requires_clearance' => true,
            'description' => '14 paid days per year, capped at 8 per half-year. 3 or more consecutive days need a medical document.',
        ]);

        LeaveType::updateOrCreate(['name' => 'Additional Leave'], [
            'days_per_year' => null, 'is_paid' => false, 'overflow_unpaid' => false, 'requires_clearance' => true,
            'description' => 'Granted at HR & Admin discretion beyond standard entitlements; treated as unpaid.',
        ]);
    }
}
