<?php

return [
    // ISO weekday numbers (1 = Monday ... 7 = Sunday) that are weekly off days.
    'weekend_days' => array_map('intval', explode(',', env('HR_WEEKEND_DAYS', '5,6'))),

    // Minutes after shift start before a check-in counts as late.
    'late_grace_minutes' => (int) env('HR_LATE_GRACE_MINUTES', 10),

    // Shared secret that biometric / access-control devices send as X-Device-Key.
    'device_key' => env('HR_DEVICE_KEY'),
];
