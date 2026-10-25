<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['user_id', 'effective_from', 'basic', 'house_rent', 'medical', 'transport', 'other_allowance', 'tax', 'other_deduction'])]
class SalaryStructure extends Model
{
    protected function casts(): array
    {
        return [
            'effective_from' => 'date:Y-m-d',
            'basic' => 'float',
            'house_rent' => 'float',
            'medical' => 'float',
            'transport' => 'float',
            'other_allowance' => 'float',
            'tax' => 'float',
            'other_deduction' => 'float',
        ];
    }

    public function gross(): float
    {
        return $this->basic + $this->house_rent + $this->medical + $this->transport + $this->other_allowance;
    }

    public function deductions(): float
    {
        return $this->tax + $this->other_deduction;
    }
}
