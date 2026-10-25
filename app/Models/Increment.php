<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['user_id', 'effective_date', 'previous_salary', 'new_salary', 'note'])]
class Increment extends Model
{
    protected function casts(): array
    {
        return ['effective_date' => 'date:Y-m-d', 'previous_salary' => 'float', 'new_salary' => 'float'];
    }
}
