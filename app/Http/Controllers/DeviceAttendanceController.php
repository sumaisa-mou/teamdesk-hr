<?php

namespace App\Http\Controllers;

use App\Models\Attendance;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class DeviceAttendanceController extends Controller
{
    /** Accepts {employee_code, timestamp, type: in|out} from an attendance device. */
    public function __invoke(Request $request): JsonResponse
    {
        $key = config('hr.device_key');
        abort_unless($key && hash_equals($key, (string) $request->header('X-Device-Key')), 401);

        $data = $request->validate([
            'employee_code' => ['required', 'string'],
            'timestamp' => ['required', 'date'],
            'type' => ['required', 'in:in,out'],
        ]);

        $user = User::where('employee_code', $data['employee_code'])->where('is_active', true)->first();
        abort_unless($user, 404, 'Unknown employee code.');

        $at = Carbon::parse($data['timestamp']);
        $date = $at->toDateString();

        if ($data['type'] === 'in') {
            Attendance::create(['user_id' => $user->id, 'date' => $date, 'check_in' => $at, 'source' => 'device']);
        } else {
            $open = Attendance::where('user_id', $user->id)->where('date', $date)
                ->whereNotNull('check_in')->whereNull('check_out')->latest('check_in')->first();

            $open
                ? $open->update(['check_out' => $at])
                : Attendance::create(['user_id' => $user->id, 'date' => $date, 'check_out' => $at, 'source' => 'device']);
        }

        return response()->json(['ok' => true]);
    }
}
