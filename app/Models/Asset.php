<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['user_id', 'category', 'name', 'identifier', 'assigned_on', 'note'])]
class Asset extends Model
{
    protected function casts(): array
    {
        return ['assigned_on' => 'date:Y-m-d'];
    }
}
