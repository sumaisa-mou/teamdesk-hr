<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['date', 'title', 'kind', 'recurrence', 'is_done', 'created_by'])]
class Reminder extends Model
{
    protected function casts(): array
    {
        return ['date' => 'date:Y-m-d', 'is_done' => 'boolean'];
    }
}
