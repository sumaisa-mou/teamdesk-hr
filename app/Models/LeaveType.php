<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'name', 'days_per_year', 'is_paid', 'description', 'period_cap_days', 'period_cap_unit', 'cap_exception_allowed',
    'medical_after_days', 'overflow_unpaid', 'requires_clearance', 'is_active', 'prorate_on_joining', 'proration_rounding',
])]
class LeaveType extends Model
{
    /** Same defaults as the table, so a type created in code behaves like one loaded from the database. */
    protected $attributes = ['prorate_on_joining' => true, 'proration_rounding' => 'nearest', 'requires_clearance' => true, 'is_active' => true];

    public const PERIODS = ['month' => 'month', 'quarter' => 'quarter', 'half_year' => 'half-year'];

    protected function casts(): array
    {
        return [
            'is_paid' => 'boolean',
            'cap_exception_allowed' => 'boolean',
            'overflow_unpaid' => 'boolean',
            'requires_clearance' => 'boolean',
            'is_active' => 'boolean',
            'prorate_on_joining' => 'boolean',
        ];
    }

    public function requests(): HasMany
    {
        return $this->hasMany(LeaveRequest::class);
    }

    public function hasCap(): bool
    {
        return $this->period_cap_days !== null && $this->period_cap_unit !== null;
    }

    /** Human-readable rules, shown to employees when they apply. @return list<string> */
    public function ruleSummary(): array
    {
        $rules = [$this->is_paid ? 'Paid leave' : 'Unpaid leave'];

        $rules[] = $this->days_per_year === null ? 'No fixed yearly total' : "{$this->days_per_year} days per calendar year";

        if ($this->days_per_year !== null && $this->prorate_on_joining) {
            $rules[] = 'Pro-rated from the joining date in the first year';
        }

        if ($this->hasCap()) {
            $rules[] = "Max {$this->period_cap_days} days per ".self::PERIODS[$this->period_cap_unit]
                .($this->cap_exception_allowed ? ' (exceptions need admin approval)' : '');
        }
        if ($this->medical_after_days) {
            $rules[] = "Medical document required for {$this->medical_after_days}+ days";
        }
        if ($this->overflow_unpaid) {
            $rules[] = 'Days beyond your balance are processed as unpaid';
        }

        return $rules;
    }
}
