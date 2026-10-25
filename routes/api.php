<?php

use App\Http\Controllers\DeviceAttendanceController;
use Illuminate\Support\Facades\Route;

// Biometric / access-control devices push punches here, authenticated by the X-Device-Key header.
Route::post('device/attendance', DeviceAttendanceController::class)
    ->middleware('throttle:120,1')
    ->name('device.attendance');
