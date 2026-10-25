<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable([
    'user_id', 'fiscal_year', 'bonus', 'actual_investment', 'rebate_basis', 'savings_certificate', 'advance_tax_paid',
    'tax_deducted_opening', 'monthly_tax_override', 'notes',
])]
class TaxProfile extends Model
{
    protected function casts(): array
    {
        return [
            'bonus' => 'float',
            'actual_investment' => 'float',
            'savings_certificate' => 'float',
            'advance_tax_paid' => 'float',
            'tax_deducted_opening' => 'float',
            'monthly_tax_override' => 'float',
        ];
    }
}
