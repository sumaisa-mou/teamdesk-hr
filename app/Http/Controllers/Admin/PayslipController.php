<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Challan;
use App\Models\Payslip;
use App\Models\User;
use App\Services\PayslipService;
use Carbon\CarbonInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class PayslipController extends Controller
{
    public function index(Request $request): Response
    {
        $month = $this->month($request->query('month'));
        $published = Payslip::whereDate('month', $month)->get()->keyBy('user_id');

        $employees = User::where('is_active', true)->orderBy('name')->get()->map(function (User $u) use ($month, $published) {
            $structure = $u->salaryStructureOn($month->copy()->endOfMonth());
            $payslip = $published->get($u->id);

            return [
                'id' => $u->id,
                'name' => $u->name,
                'employee_code' => $u->employee_code,
                'gross' => $structure ? round($structure->gross(), 2) : null,
                'payslip_id' => $payslip?->id,
                'imported' => (bool) ($payslip?->data['imported'] ?? false),
                'net' => $payslip?->net,
                'published_at' => $payslip?->published_at->toDateString(),
            ];
        });

        return Inertia::render('admin/payslips', [
            'month' => $month->format('Y-m'),
            'employees' => $employees,
            'challans' => Challan::with('user:id,name')->latest()->limit(30)->get()->map(fn (Challan $c) => [
                'id' => $c->id,
                'employee' => $c->user->name,
                'title' => $c->title,
                'month' => $c->month?->format('Y-m'),
                'original_name' => $c->original_name,
            ]),
        ]);
    }

    /** Generate and publish payslips for the chosen employees (or everyone with a salary structure). */
    public function publish(Request $request, PayslipService $service): RedirectResponse
    {
        $data = $request->validate([
            'month' => ['required', 'date_format:Y-m'],
            'user_ids' => ['nullable', 'array'],
            'user_ids.*' => ['integer', 'exists:users,id'],
        ]);

        $month = $this->month($data['month']);
        $users = User::where('is_active', true)
            ->when($data['user_ids'] ?? null, fn ($q, $ids) => $q->whereIn('id', $ids))
            ->get();

        $count = 0;
        $kept = 0;
        foreach ($users as $user) {
            if (Payslip::where('user_id', $user->id)->whereDate('month', $month)->get()->contains(fn ($p) => $p->data['imported'] ?? false)) {
                $kept++;

                continue; // entered as already paid; unpublish it first to generate a fresh one
            }

            $slip = $service->build($user, $month);
            if (! $slip['totals']) {
                continue;
            }

            Payslip::updateOrCreate(
                ['user_id' => $user->id, 'month' => $month->toDateString()],
                [
                    'gross' => $slip['totals']['gross'],
                    'earned' => $slip['totals']['earned'],
                    'deductions' => $slip['totals']['fixed_deductions'],
                    'net' => $slip['totals']['net'],
                    'data' => $slip,
                    'published_by' => $request->user()->id,
                    'published_at' => now(),
                ],
            );
            $count++;
        }

        $note = $kept ? " {$kept} entered-as-paid payslip(s) were left as they are." : '';

        return back()->with($count ? 'success' : 'error', $count
            ? "Published {$count} payslip(s) for {$month->format('F Y')}.{$note}"
            : 'Nothing published: employees need a salary structure first.'.$note);
    }

    public function destroy(Payslip $payslip): RedirectResponse
    {
        $payslip->delete();

        return back()->with('success', 'Payslip unpublished.');
    }

    public function storeChallan(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'user_id' => ['required', 'exists:users,id'],
            'month' => ['nullable', 'date_format:Y-m'],
            'title' => ['required', 'string', 'max:150'],
            'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ]);

        $file = $request->file('file');

        Challan::create([
            'user_id' => $data['user_id'],
            'month' => $data['month'] ? $data['month'].'-01' : null,
            'title' => $data['title'],
            'path' => $file->store('challans'),
            'original_name' => $file->getClientOriginalName(),
            'size' => $file->getSize(),
            'uploaded_by' => $request->user()->id,
        ]);

        return back()->with('success', 'Challan copy uploaded.');
    }

    public function destroyChallan(Challan $challan): RedirectResponse
    {
        Storage::delete($challan->path);
        $challan->delete();

        return back()->with('success', 'Challan copy deleted.');
    }

    private function month(?string $value): CarbonInterface
    {
        return preg_match('/^\d{4}-\d{2}$/', (string) $value)
            ? Carbon::createFromFormat('Y-m-d', $value.'-01')->startOfMonth()
            : now()->startOfMonth();
    }
}
