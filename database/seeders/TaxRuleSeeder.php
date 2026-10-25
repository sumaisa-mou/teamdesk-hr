<?php

namespace Database\Seeders;

use App\Models\TaxRuleSet;
use Illuminate\Database\Seeder;

/** Starting rules from the company "Tax Calculation Procedure on salary" sheet; admin edits them under Admin > Tax Settings. */
class TaxRuleSeeder extends Seeder
{
    public function run(): void
    {
        $common = [
            'exempt_rate' => 1 / 3, 'exempt_cap' => 500000,
            'rebate_income_rate' => 0.03, 'rebate_investment_rate' => 0.15, 'rebate_cap' => 1000000,
            'min_tax' => 5000,
        ];
        $bands = fn (int $taxFree) => [
            ['width' => $taxFree, 'rate' => 0], ['width' => 300000, 'rate' => 10], ['width' => 400000, 'rate' => 15],
            ['width' => 500000, 'rate' => 20], ['width' => 2000000, 'rate' => 25], ['width' => null, 'rate' => 30],
        ];

        TaxRuleSet::firstOrCreate(['key' => 'male', 'fiscal_year' => 2026], [...$common, 'min_tax_threshold' => 350000, 'slabs' => $bands(400000)]);
        TaxRuleSet::firstOrCreate(['key' => 'female', 'fiscal_year' => 2026], [...$common, 'min_tax_threshold' => 400000, 'slabs' => $bands(450000)]);
    }
}
