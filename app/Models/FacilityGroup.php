<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

#[Fillable(['facility_id', 'color'])]
class FacilityGroup extends Model
{
    /** Soft pastel palette, cycled for new pairs. */
    public const COLORS = ['sky', 'mint', 'lavender', 'peach', 'rose', 'lemon', 'aqua', 'blush'];

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'facility_group_user')->withPivot('facility_id')->orderBy('name');
    }
}
