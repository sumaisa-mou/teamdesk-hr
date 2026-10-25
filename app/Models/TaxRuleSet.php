<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable([
    'key', 'fiscal_year', 'exempt_rate', 'exempt_cap', 'rebate_income_rate', 'rebate_investment_rate', 'rebate_cap',
    'min_tax', 'min_tax_threshold', 'slabs',
])]
class TaxRuleSet extends Model
{
    protected function casts(): array
    {
        return [
            'exempt_rate' => 'float',
            'exempt_cap' => 'float',
            'rebate_income_rate' => 'float',
            'rebate_investment_rate' => 'float',
            'rebate_cap' => 'float',
            'min_tax' => 'float',
            'min_tax_threshold' => 'float',
            'slabs' => 'array',
        ];
    }
}
