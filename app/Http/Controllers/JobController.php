<?php

namespace App\Http\Controllers;

use App\Models\Facility;
use App\Services\PayslipService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class JobController extends Controller
{
    public function show(Request $request, PayslipService $payslips): Response
    {
        $user = $request->user();

        return Inertia::render('job', [
            'job' => $user->only(['designation', 'department', 'joining_date', 'shift_start', 'shift_end']),
            'salary' => $payslips->current($user),
            'increments' => $user->increments()->orderByDesc('effective_date')->get(),
            'promotions' => $user->promotions()->orderByDesc('effective_date')->get(),
            'perks' => Facility::where('is_active', true)->whereDoesntHave('excluded', fn ($q) => $q->where('users.id', $user->id))->get(['id', 'name', 'description', 'kind', 'color']),
            'assets' => $user->assets()->orderBy('category')->orderBy('name')->get(),
        ]);
    }
}
