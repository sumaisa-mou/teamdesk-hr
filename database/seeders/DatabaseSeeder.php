<?php

namespace Database\Seeders;

use App\Models\Announcement;
use App\Models\Holiday;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([LeaveTypeSeeder::class, FacilitySeeder::class, TaxRuleSeeder::class]);

        $admin = User::updateOrCreate(['email' => 'admin@example.com'], [
            'name' => 'HR Admin', 'password' => 'password', 'role' => 'admin', 'employee_code' => 'EMP001',
            'designation' => 'HR Manager', 'department' => 'Human Resources', 'joining_date' => now()->subYears(3),
            'email_verified_at' => now(),
        ]);

        if (app()->environment('local') && ! User::where('email', 'employee@example.com')->exists()) {
            $employee = User::create([
                'name' => 'Demo Employee', 'email' => 'employee@example.com', 'password' => 'password',
                'role' => 'employee', 'employee_code' => 'EMP002', 'designation' => 'Software Engineer',
                'department' => 'Engineering', 'joining_date' => now()->subYear(), 'email_verified_at' => now(),
                'phone' => '01700000000', 'address' => 'Dhaka',
            ]);
            $employee->salaryStructures()->create([
                'effective_from' => now()->subYear(), 'basic' => 30000, 'house_rent' => 12000, 'medical' => 3000,
                'transport' => 3000, 'other_allowance' => 2000, 'tax' => 1500, 'other_deduction' => 0,
            ]);
            $employee->assets()->createMany([
                ['category' => 'device', 'name' => 'MacBook Pro 14"', 'identifier' => 'SN-MBP-0042', 'assigned_on' => now()->subYear()],
                ['category' => 'facility', 'name' => 'Parking slot', 'identifier' => 'P-12'],
            ]);
            Holiday::create(['date' => now()->addDays(5)->toDateString(), 'name' => 'Sample Holiday']);
        }

        Announcement::firstOrCreate(['title' => 'Welcome to the HR portal'], [
            'body' => 'Use this portal to check in, apply for leave and view your payslip.', 'created_by' => $admin->id,
        ]);
    }
}
