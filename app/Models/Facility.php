<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'description', 'kind', 'group_size', 'unit_cost', 'leave_reduces', 'color', 'is_active'])]
class Facility extends Model
{
    public const COLORS = ['indigo', 'emerald', 'amber', 'rose', 'sky', 'violet'];

    protected function casts(): array
    {
        return [
            'group_size' => 'integer',
            'unit_cost' => 'float',
            'leave_reduces' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    /** Employees who opted out of (or were removed from) this facility. */
    public function excluded(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'facility_exclusions');
    }

    /** Locked pairs / teams that share a unit. */
    public function groups(): HasMany
    {
        return $this->hasMany(FacilityGroup::class);
    }

    public function isDaily(): bool
    {
        return $this->kind === 'daily';
    }
}
