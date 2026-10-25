<?php

namespace App\Http\Controllers;

use App\Models\Challan;
use App\Models\Payslip;
use App\Models\User;
use App\Services\PayslipService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PayslipController extends Controller
{
    /** Current salary breakdown, the monthly payslips HR has published, and challan copies uploaded by admin. */
    public function index(Request $request, PayslipService $service): Response
    {
        $user = $this->subject($request);

        return Inertia::render('payslip/index', [
            'employee' => $user->only(['id', 'name', 'employee_code', 'designation', 'department']),
            'current' => $service->current($user),
            'payslips' => $user->payslips()->orderByDesc('month')->get()->map(fn (Payslip $p) => [
                'id' => $p->id,
                'month' => $p->month->format('Y-m'),
                'gross' => $p->gross,
                'deductions' => $p->deductions + ($p->gross - $p->earned),
                'net' => $p->net,
                'published_at' => $p->published_at->toDateString(),
            ]),
            'challans' => $user->challans()->orderByDesc('month')->orderByDesc('id')->get()->map(fn (Challan $c) => [
                'id' => $c->id,
                'title' => $c->title,
                'month' => $c->month?->format('Y-m'),
                'original_name' => $c->original_name,
                'size' => $c->size,
                'uploaded_at' => $c->created_at->toDateString(),
            ]),
        ]);
    }

    public function show(Request $request, Payslip $payslip): Response
    {
        $this->authorizeOwner($request, $payslip->user_id);

        return Inertia::render('payslip/show', [
            'employee' => $payslip->user->only(['id', 'name', 'employee_code', 'designation', 'department']),
            'payslip' => $payslip->data,
            'published_at' => $payslip->published_at->toDateString(),
        ]);
    }

    public function pdf(Request $request, Payslip $payslip)
    {
        $this->authorizeOwner($request, $payslip->user_id);

        return Pdf::loadView('payslip-pdf', [
            'payslip' => $payslip->data,
            'employee' => $payslip->user,
            'issued' => $payslip->published_at->toDateString(),
        ])->download('payslip-'.$payslip->month->format('Y-m').'.pdf');
    }

    public function challan(Request $request, Challan $challan): StreamedResponse
    {
        $this->authorizeOwner($request, $challan->user_id);

        return Storage::download($challan->path, $challan->original_name);
    }

    private function subject(Request $request): User
    {
        $user = $request->user();

        return $user->isAdmin() && $request->filled('user') ? User::findOrFail($request->query('user')) : $user;
    }

    private function authorizeOwner(Request $request, int $ownerId): void
    {
        abort_unless($request->user()->isAdmin() || $request->user()->id === $ownerId, 403);
    }
}
