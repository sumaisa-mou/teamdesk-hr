<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['user_id', 'month', 'gross', 'earned', 'deductions', 'net', 'data', 'published_by', 'published_at'])]
class Payslip extends Model
{
    protected function casts(): array
    {
        return [
            'month' => 'date:Y-m-d',
            'gross' => 'float',
            'earned' => 'float',
            'deductions' => 'float',
            'net' => 'float',
            'data' => 'array',
            'published_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
