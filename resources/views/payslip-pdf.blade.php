<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
    body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #1e1b3a; }
    h1 { font-size: 20px; margin: 0; color: #4338ca; }
    .muted { color: #6b6b85; }
    .head { border-bottom: 2px solid #4338ca; padding-bottom: 8px; margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; background: #eeedf9; font-size: 9px; text-transform: uppercase; padding: 4px 6px; }
    td { padding: 3px 6px; border-bottom: 1px solid #e5e4f2; }
    .r { text-align: right; }
    .box { width: 48%; vertical-align: top; }
    .net { background: #4338ca; color: #fff; padding: 10px; text-align: center; margin: 12px 0; }
    .net b { font-size: 20px; }
</style>
</head>
<body>
@php($t = $payslip['totals'])
@php($money = fn ($v) => number_format((float) $v, 2))
<div class="head">
    <h1>{{ config('app.name') }} — Payslip</h1>
    <div class="muted">{{ \Illuminate\Support\Carbon::createFromFormat('Y-m', $payslip['month'])->format('F Y') }} · issued {{ $issued }}</div>
</div>

<table style="margin-bottom:12px">
    <tr>
        <td><b>{{ $employee->name }}</b><br><span class="muted">{{ $employee->designation }} · {{ $employee->department }}</span></td>
        <td class="r muted">Employee ID: {{ $employee->employee_code ?? '—' }}</td>
    </tr>
</table>

<table>
    <tr>
        <td class="box">
            <table>
                <tr><th colspan="2">Earnings</th></tr>
                @foreach (['basic' => 'Basic', 'house_rent' => 'House rent', 'medical' => 'Medical', 'transport' => 'Transport', 'other_allowance' => 'Other allowance'] as $k => $label)
                    <tr><td>{{ $label }}</td><td class="r">{{ $money($payslip['structure'][$k]) }}</td></tr>
                @endforeach
                <tr><td><b>Gross</b></td><td class="r"><b>{{ $money($t['gross']) }}</b></td></tr>
            </table>
        </td>
        <td style="width:4%"></td>
        <td class="box">
            <table>
                <tr><th colspan="2">Deductions</th></tr>
                <tr><td>Absent / unpaid days ({{ $t['absent_days'] }})</td><td class="r">{{ $money($t['absence_deduction']) }}</td></tr>
                <tr><td>Tax</td><td class="r">{{ $money($payslip['structure']['tax']) }}</td></tr>
                <tr><td>Other deduction</td><td class="r">{{ $money($payslip['structure']['other_deduction']) }}</td></tr>
                <tr><td><b>Total</b></td><td class="r"><b>{{ $money($t['absence_deduction'] + $t['fixed_deductions']) }}</b></td></tr>
            </table>
        </td>
    </tr>
</table>

@if (! empty($payslip['tax']))
    @php($tx = $payslip['tax'])
    <table style="margin-bottom:8px">
        <tr><th colspan="2">Income tax · fiscal year {{ $tx['label'] }}</th></tr>
        <tr><td>Taxable income for the year</td><td class="r">{{ $money($tx['annual']['taxable']) }}</td></tr>
        <tr><td>Tax for the year (after rebate)</td><td class="r">{{ $money($tx['annual']['net_payable']) }}</td></tr>
        <tr><td>Advance tax paid</td><td class="r">{{ $money($tx['annual']['advance']) }}</td></tr>
        <tr><td>Already deducted in earlier months</td><td class="r">{{ $money($tx['deducted_before']) }}</td></tr>
        <tr><td><b>Tax deducted this month</b></td><td class="r"><b>{{ $money($tx['tds']) }}</b></td></tr>
    </table>
@endif

<div class="net">Net pay<br><b>{{ $money($t['net']) }}</b></div>

@if (empty($payslip['imported']))
<table>
    <tr><th>Date</th><th>Day</th><th>Status</th><th>In</th><th>Out</th><th class="r">Earned</th></tr>
    @foreach ($payslip['days'] as $d)
        <tr>
            <td>{{ $d['date'] }}</td><td>{{ $d['weekday'] }}</td><td>{{ str_replace('_', ' ', $d['status']) }}</td>
            <td>{{ $d['check_in'] ?? '—' }}</td><td>{{ $d['check_out'] ?? '—' }}</td><td class="r">{{ $money($d['amount']) }}</td>
        </tr>
    @endforeach
</table>
@else
<p class="muted">Salary paid before this system; entered by HR.</p>
@endif
</body>
</html>
