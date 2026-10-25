<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['user_id', 'effective_date', 'from_designation', 'to_designation', 'note'])]
class Promotion extends Model
{
    protected function casts(): array
    {
        return ['effective_date' => 'date:Y-m-d'];
    }
}
