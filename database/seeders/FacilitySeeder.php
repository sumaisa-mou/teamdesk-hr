<?php

namespace Database\Seeders;

use App\Models\Facility;
use Illuminate\Database\Seeder;

class FacilitySeeder extends Seeder
{
    public function run(): void
    {
        Facility::firstOrCreate(['name' => 'Office Lunch'], [
            'description' => 'Lunch provided every working day. People on leave are not counted.',
            'kind' => 'daily', 'group_size' => 1, 'leave_reduces' => true, 'color' => 'amber',
        ]);

        Facility::firstOrCreate(['name' => 'Claude Subscription'], [
            'description' => 'Monthly Claude seat, one seat shared by every 2 employees.',
            'kind' => 'monthly', 'group_size' => 2, 'leave_reduces' => false, 'color' => 'violet',
        ]);
    }
}
