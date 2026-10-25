<?php

use App\Http\Controllers\Admin\AnnouncementController;
use App\Http\Controllers\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Admin\EmployeeController;
use App\Http\Controllers\Admin\EmployeeRecordController;
use App\Http\Controllers\Admin\FacilityController;
use App\Http\Controllers\Admin\HolidayController;
use App\Http\Controllers\Admin\LeaveApprovalController;
use App\Http\Controllers\Admin\LeaveTypeController;
use App\Http\Controllers\Admin\PayslipController as AdminPayslipController;
use App\Http\Controllers\Admin\ReminderController;
use App\Http\Controllers\Admin\TaxSettingController;
use App\Http\Controllers\AttendanceController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\JobController;
use App\Http\Controllers\LeaveController;
use App\Http\Controllers\PayslipController;
use App\Http\Controllers\PersonalProfileController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/dashboard')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');

    Route::get('attendance', [AttendanceController::class, 'index'])->name('attendance.index');
    Route::post('attendance/check-in', [AttendanceController::class, 'checkIn'])->name('attendance.check-in');
    Route::post('attendance/check-out', [AttendanceController::class, 'checkOut'])->name('attendance.check-out');

    Route::get('leaves', [LeaveController::class, 'index'])->name('leaves.index');
    Route::post('leaves', [LeaveController::class, 'store'])->name('leaves.store');
    Route::get('leaves/{leave}/document', [LeaveController::class, 'document'])->name('leaves.document');
    Route::delete('leaves/{leave}', [LeaveController::class, 'destroy'])->name('leaves.destroy');

    Route::get('payslip', [PayslipController::class, 'index'])->name('payslip.index');
    Route::get('payslip/{payslip}', [PayslipController::class, 'show'])->name('payslip.show');
    Route::get('payslip/{payslip}/pdf', [PayslipController::class, 'pdf'])->name('payslip.pdf');
    Route::get('challans/{challan}', [PayslipController::class, 'challan'])->name('challans.download');

    Route::get('my-profile', [PersonalProfileController::class, 'show'])->name('my-profile.show');
    Route::patch('my-profile', [PersonalProfileController::class, 'update'])->name('my-profile.update');

    Route::get('job', [JobController::class, 'show'])->name('job.show');

    Route::get('employees', [EmployeeController::class, 'index'])->name('employees.index');

    Route::middleware('admin')->prefix('admin')->name('admin.')->group(function () {
        Route::get('employees/create', [EmployeeController::class, 'create'])->name('employees.create');
        Route::post('employees', [EmployeeController::class, 'store'])->name('employees.store');
        Route::get('employees/{employee}', [EmployeeController::class, 'show'])->name('employees.show');
        Route::patch('employees/{employee}', [EmployeeController::class, 'update'])->name('employees.update');

        Route::post('employees/{employee}/salary', [EmployeeRecordController::class, 'salary'])->name('employees.salary');
        Route::post('employees/{employee}/past-payslips', [EmployeeRecordController::class, 'pastPayslips'])->name('employees.past-payslips');
        Route::post('employees/{employee}/past-leave', [EmployeeRecordController::class, 'pastLeave'])->name('employees.past-leave');
        Route::put('employees/{employee}/tax-override', [EmployeeRecordController::class, 'taxOverride'])->name('employees.tax-override');
        Route::delete('employees/{employee}/tax-override/{month}', [EmployeeRecordController::class, 'clearTaxOverride'])->name('employees.tax-override.clear');
        Route::put('employees/{employee}/tax-profile', [EmployeeRecordController::class, 'taxProfile'])->name('employees.tax-profile');
        Route::post('employees/{employee}/increments', [EmployeeRecordController::class, 'increment'])->name('employees.increments');
        Route::post('employees/{employee}/promotions', [EmployeeRecordController::class, 'promotion'])->name('employees.promotions');
        Route::post('employees/{employee}/assets', [EmployeeRecordController::class, 'asset'])->name('employees.assets');
        Route::delete('assets/{asset}', [EmployeeRecordController::class, 'destroyAsset'])->name('assets.destroy');
        Route::post('employees/{employee}/attendance', [EmployeeRecordController::class, 'attendance'])->name('employees.attendance');
        Route::delete('attendance/{attendance}', [EmployeeRecordController::class, 'destroyAttendance'])->name('attendance.destroy');

        Route::get('leave-requests', [LeaveApprovalController::class, 'index'])->name('leave-requests.index');
        Route::patch('leave-requests/{leave}', [LeaveApprovalController::class, 'update'])->name('leave-requests.update');

        Route::get('dashboard', AdminDashboardController::class)->name('dashboard');
        Route::post('reminders', [ReminderController::class, 'store'])->name('reminders.store');
        Route::patch('reminders/{reminder}/toggle', [ReminderController::class, 'toggle'])->name('reminders.toggle');
        Route::delete('reminders/{reminder}', [ReminderController::class, 'destroy'])->name('reminders.destroy');

        Route::get('facilities', [FacilityController::class, 'index'])->name('facilities.index');
        Route::post('facilities', [FacilityController::class, 'store'])->name('facilities.store');
        Route::patch('facilities/{facility}', [FacilityController::class, 'update'])->name('facilities.update');
        Route::delete('facilities/{facility}', [FacilityController::class, 'destroy'])->name('facilities.destroy');
        Route::post('facilities/{facility}/groups', [FacilityController::class, 'storeGroup'])->name('facilities.groups.store');
        Route::post('facilities/{facility}/groups/auto', [FacilityController::class, 'autoGroups'])->name('facilities.groups.auto');
        Route::patch('facilities/{facility}/groups/{group}', [FacilityController::class, 'updateGroup'])->name('facilities.groups.update');
        Route::delete('facilities/{facility}/groups/{group}', [FacilityController::class, 'destroyGroup'])->name('facilities.groups.destroy');
        Route::put('facilities/{facility}/members/{user}', [FacilityController::class, 'member'])->name('facilities.member');

        Route::get('leave-types', [LeaveTypeController::class, 'index'])->name('leave-types.index');
        Route::post('leave-types', [LeaveTypeController::class, 'store'])->name('leave-types.store');
        Route::patch('leave-types/{leaveType}', [LeaveTypeController::class, 'update'])->name('leave-types.update');
        Route::delete('leave-types/{leaveType}', [LeaveTypeController::class, 'destroy'])->name('leave-types.destroy');

        Route::get('tax', [TaxSettingController::class, 'index'])->name('tax.index');
        Route::get('tax/employees', [TaxSettingController::class, 'employees'])->name('tax.employees');
        Route::put('tax/{ruleSet}', [TaxSettingController::class, 'update'])->name('tax.update');
        Route::post('tax/copy', [TaxSettingController::class, 'copy'])->name('tax.copy');
        Route::post('tax/preview', [TaxSettingController::class, 'preview'])->name('tax.preview');

        Route::get('payslips', [AdminPayslipController::class, 'index'])->name('payslips.index');
        Route::post('payslips/publish', [AdminPayslipController::class, 'publish'])->name('payslips.publish');
        Route::delete('payslips/{payslip}', [AdminPayslipController::class, 'destroy'])->name('payslips.destroy');
        Route::post('challans', [AdminPayslipController::class, 'storeChallan'])->name('challans.store');
        Route::delete('challans/{challan}', [AdminPayslipController::class, 'destroyChallan'])->name('challans.destroy');

        Route::get('announcements', [AnnouncementController::class, 'index'])->name('announcements.index');
        Route::post('announcements', [AnnouncementController::class, 'store'])->name('announcements.store');
        Route::delete('announcements/{announcement}', [AnnouncementController::class, 'destroy'])->name('announcements.destroy');

        Route::put('settings/weekend', [HolidayController::class, 'updateWeekend'])->name('settings.weekend');
        Route::get('holidays', [HolidayController::class, 'index'])->name('holidays.index');
        Route::post('holidays', [HolidayController::class, 'store'])->name('holidays.store');
        Route::delete('holidays/{holiday}', [HolidayController::class, 'destroy'])->name('holidays.destroy');
    });
});

require __DIR__.'/settings.php';
