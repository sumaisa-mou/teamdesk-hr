<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AnnouncementController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/announcements', [
            'announcements' => Announcement::latest()->get(['id', 'title', 'body', 'created_at']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Announcement::create([
            ...$request->validate([
                'title' => ['required', 'string', 'max:150'],
                'body' => ['required', 'string', 'max:2000'],
            ]),
            'created_by' => $request->user()->id,
        ]);

        return back()->with('success', 'Announcement published.');
    }

    public function destroy(Announcement $announcement): RedirectResponse
    {
        $announcement->delete();

        return back()->with('success', 'Announcement deleted.');
    }
}
