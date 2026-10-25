<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PersonalProfileController extends Controller
{
    public function show(Request $request): Response
    {
        return Inertia::render('my-profile', [
            'profile' => $request->user()->only([
                'name', 'email', 'employee_code', 'department', 'designation', 'phone', 'gender',
                'date_of_birth', 'address', 'emergency_contact_name', 'emergency_contact_phone', 'joining_date',
            ]),
        ]);
    }

    /** Employees may only edit contact details; everything else is maintained by HR. */
    public function update(Request $request): RedirectResponse
    {
        $request->user()->update($request->validate([
            'phone' => ['nullable', 'string', 'max:30'],
            'address' => ['nullable', 'string', 'max:500'],
            'emergency_contact_name' => ['nullable', 'string', 'max:100'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:30'],
        ]));

        return back()->with('success', 'Profile updated.');
    }
}
