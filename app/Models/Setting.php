<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['value' => 'array'];
    }

    /** Weekly off days as ISO weekday numbers (1 = Monday ... 7 = Sunday); admin-editable, falls back to config. @return list<int> */
    public static function weekendDays(): array
    {
        $row = static::find('weekend_days');

        return $row ? array_map('intval', $row->value ?? []) : config('hr.weekend_days');
    }

    /** @param list<int> $days */
    public static function setWeekendDays(array $days): void
    {
        $days = array_values(array_unique(array_map('intval', $days)));
        sort($days);

        static::updateOrCreate(['key' => 'weekend_days'], ['value' => $days]);
    }
}
