import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { EmployeeForm } from '@/components/hr/employee-form';
import type { EmployeeData } from '@/components/hr/employee-form';
import {
    Field,
    NativeSelect,
    Page,
    PageTitle,
    StatusBadge,
    Table,
    fmtDate,
    money,
} from '@/components/hr/ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Salary = {
    id: number;
    effective_from: string;
    basic: number;
    house_rent: number;
    medical: number;
    transport: number;
    other_allowance: number;
    tax: number;
    other_deduction: number;
};

type TaxAnnual = {
    salary: number;
    bonus: number;
    total: number;
    exempt: number;
    taxable: number;
    slabs: { income: number; rate: number; tax: number }[];
    tax_before_rebate: number;
    rebate: {
        by_income: number;
        by_investment: number;
        cap: number;
        assumed: boolean;
        amount: number;
    };
    savings_certificate: number;
    net_payable: number;
    min_tax_applied: boolean;
    advance: number;
    after_advance: number;
    monthly_even: number;
    investment_required: number | null;
};
type TaxProps = {
    fiscal_year: number;
    label: string;
    profile: {
        bonus: number;
        actual_investment: number;
        rebate_basis: string;
        savings_certificate: number;
        advance_tax_paid: number;
        tax_deducted_opening: number;
        monthly_tax_override: number | null;
        notes: string | null;
    };
    rules_found: boolean;
    gender: string | null;
    month: string;
    ledger: {
        month: string;
        status: 'published' | 'missing' | 'this_month' | 'upcoming';
        amount: number;
        manual: boolean;
        note: string | null;
        cumulative: number;
        even_cumulative: number;
    }[];
    monthly: null | {
        calculated: number;
        even_share: number;
        manual: boolean;
        manual_note: string | null;
        fair_share: number;
        extra_paid: number;
        adjustment_per_month: number;
        tds: number;
        override: boolean;
        annual: TaxAnnual;
        deducted_before: number;
        still_owed: number;
        after_this_month: number;
        credit: number;
        months_left: number;
        missing_months: number;
    };
};
type LeaveBalance = {
    id: number;
    name: string;
    total: number | null;
    full_total: number | null;
    prorated: boolean;
    prorate_note: string | null;
    used: number;
    pending: number;
    left: number | null;
    rules: string[];
};

type Props = {
    pastPay: {
        months: {
            month: string;
            label: string;
            gross: number;
            other_deduction: number;
            suggested_tax: number;
        }[];
        has_salary: boolean;
    };
    leaveTypes: { id: number; name: string }[];
    leaveYear: number;
    leaveBalances: LeaveBalance[];
    tax: TaxProps;
    employee: EmployeeData & { id: number };
    salary: Salary | null;
    salaryHistory: Salary[];
    increments: {
        id: number;
        effective_date: string;
        previous_salary: number;
        new_salary: number;
        note: string | null;
    }[];
    promotions: {
        id: number;
        effective_date: string;
        from_designation: string | null;
        to_designation: string;
        note: string | null;
    }[];
    assets: {
        id: number;
        category: string;
        name: string;
        identifier: string | null;
        assigned_on: string | null;
    }[];
    attendance: {
        id: number;
        date: string;
        check_in: string | null;
        check_out: string | null;
        source: string;
        note: string | null;
    }[];
};

const today = () => new Date().toISOString().slice(0, 10);
const ask = (msg: string, fn: () => void) => confirm(msg) && fn();

function SalaryForm({ id, salary }: { id: number; salary: Salary | null }) {
    const form = useForm({
        effective_from: today(),
        basic: String(salary?.basic ?? 0),
        house_rent: String(salary?.house_rent ?? 0),
        medical: String(salary?.medical ?? 0),
        transport: String(salary?.transport ?? 0),
        other_allowance: String(salary?.other_allowance ?? 0),
        other_deduction: String(salary?.other_deduction ?? 0),
    });
    const f = (k: keyof typeof form.data) => ({
        name: k,
        value: form.data[k],
        onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
            form.setData(k, e.target.value),
        error: form.errors[k],
    });
    const gross = [
        'basic',
        'house_rent',
        'medical',
        'transport',
        'other_allowance',
    ].reduce(
        (t, k) => t + Number(form.data[k as keyof typeof form.data] || 0),
        0,
    );

    return (
        <form
            className="grid gap-3"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(`/admin/employees/${id}/salary`, {
                    preserveScroll: true,
                });
            }}
        >
            <div className="grid gap-3 sm:grid-cols-3">
                <Field
                    label="Effective from"
                    type="date"
                    required
                    {...f('effective_from')}
                />
                <Field
                    label="Basic"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    {...f('basic')}
                />
                <Field
                    label="House rent"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    {...f('house_rent')}
                />
                <Field
                    label="Medical"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    {...f('medical')}
                />
                <Field
                    label="Transport"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    {...f('transport')}
                />
                <Field
                    label="Other allowance"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    {...f('other_allowance')}
                />
                <Field
                    label="Other deduction"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    {...f('other_deduction')}
                />
            </div>
            <div className="flex items-center gap-4">
                <Button type="submit" disabled={form.processing}>
                    Save new structure
                </Button>
                <span className="text-sm text-muted-foreground">
                    Gross: {money(gross)} · per day ≈ {money(gross / 30)}
                </span>
            </div>
        </form>
    );
}

function MiniForm({
    url,
    initial,
    children,
    button,
}: {
    url: string;
    initial: Record<string, string>;
    children: (f: (k: string) => object) => React.ReactNode;
    button: string;
}) {
    const form = useForm<Record<string, string>>(initial);
    const f = (k: string) => ({
        name: k,
        value: form.data[k],
        onChange: (
            e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
        ) => form.setData(k, e.target.value),
        error: form.errors[k],
    });
    return (
        <form
            className="mt-3 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(url, {
                    preserveScroll: true,
                    onSuccess: () => form.reset(),
                });
            }}
        >
            {children(f)}
            <div className="flex items-end">
                <Button
                    type="submit"
                    variant="outline"
                    disabled={form.processing}
                >
                    {button}
                </Button>
            </div>
        </form>
    );
}

function PastPayCard({ id, data }: { id: number; data: Props['pastPay'] }) {
    type Row = {
        month: string;
        label: string;
        include: boolean;
        gross: string;
        tax: string;
        other_deduction: string;
    };
    const [rows, setRows] = useState<Row[]>(() =>
        data.months.map((m) => ({
            month: m.month,
            label: m.label,
            include: true,
            gross: String(m.gross),
            tax: String(m.suggested_tax),
            other_deduction: String(m.other_deduction),
        })),
    );
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const set = (i: number, k: keyof Row, v: string | boolean) =>
        setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
    const chosen = rows.filter((r) => r.include);

    if (data.months.length === 0) return null;

    return (
        <Card id="past-pay">
            <CardHeader>
                <CardTitle>Salary already paid (before this system)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                    For months this person was already paid outside the system,
                    such as someone who joined in August and received two
                    salaries. Each row becomes a published payslip with no
                    attendance check, and its tax counts as already deducted, so
                    later tax is worked out correctly.
                </p>
                <div className="overflow-x-auto rounded-lg border">
                    <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-left text-xs text-muted-foreground uppercase">
                            <tr>
                                <th className="px-3 py-2" />
                                <th className="px-3 py-2 font-medium">Month</th>
                                <th className="px-3 py-2 font-medium">
                                    Gross paid
                                </th>
                                <th className="px-3 py-2 font-medium">
                                    Tax deducted
                                </th>
                                <th className="px-3 py-2 font-medium">
                                    Other deduction
                                </th>
                                <th className="px-3 py-2 text-right font-medium">
                                    Net paid
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {rows.map((r, i) => (
                                <tr
                                    key={r.month}
                                    className={r.include ? '' : 'opacity-50'}
                                >
                                    <td className="px-3 py-2">
                                        <input
                                            type="checkbox"
                                            checked={r.include}
                                            onChange={(e) =>
                                                set(
                                                    i,
                                                    'include',
                                                    e.target.checked,
                                                )
                                            }
                                            className="size-4 accent-indigo-600"
                                            aria-label={`Include ${r.label}`}
                                        />
                                    </td>
                                    <td className="px-3 py-2 font-medium">
                                        {r.label}
                                    </td>
                                    {(
                                        [
                                            'gross',
                                            'tax',
                                            'other_deduction',
                                        ] as const
                                    ).map((k) => (
                                        <td key={k} className="px-3 py-2">
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                value={r[k]}
                                                disabled={!r.include}
                                                onChange={(e) =>
                                                    set(i, k, e.target.value)
                                                }
                                                className="h-8 w-32 rounded-md border bg-transparent px-2 text-sm tabular-nums"
                                            />
                                        </td>
                                    ))}
                                    <td className="px-3 py-2 text-right tabular-nums">
                                        {money(
                                            Number(r.gross || 0) -
                                                Number(r.tax || 0) -
                                                Number(r.other_deduction || 0),
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p className="text-xs text-muted-foreground">
                    Tax deducted is pre-filled with an even share of this year's
                    tax as a guess. Replace it with what was really deducted.
                    Untick a month to leave it for the normal payslip run.
                </p>
                {Object.values(errors)[0] && (
                    <p className="text-sm text-red-600 dark:text-red-400">
                        {Object.values(errors)[0]}
                    </p>
                )}
                <Button
                    disabled={busy || chosen.length === 0}
                    onClick={() => {
                        setBusy(true);
                        router.post(
                            `/admin/employees/${id}/past-payslips`,
                            {
                                rows: chosen.map(
                                    ({
                                        month,
                                        gross,
                                        tax,
                                        other_deduction,
                                    }) => ({
                                        month,
                                        gross,
                                        tax,
                                        other_deduction,
                                    }),
                                ),
                            },
                            {
                                preserveScroll: true,
                                onError: (e) => setErrors(e),
                                onFinish: () => setBusy(false),
                            },
                        );
                    }}
                >
                    Save {chosen.length} payslip(s) as already paid
                </Button>
            </CardContent>
        </Card>
    );
}

function PastLeaveCard({
    id,
    types,
}: {
    id: number;
    types: Props['leaveTypes'];
}) {
    const form = useForm({
        leave_type_id: String(types[0]?.id ?? ''),
        start_date: '',
        end_date: '',
        reason: '',
    });

    return (
        <Card>
            <CardHeader>
                <CardTitle>Record leave already taken</CardTitle>
            </CardHeader>
            <CardContent>
                <form
                    className="grid gap-3 sm:grid-cols-5"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(`/admin/employees/${id}/past-leave`, {
                            preserveScroll: true,
                            onSuccess: () =>
                                form.reset('start_date', 'end_date', 'reason'),
                        });
                    }}
                >
                    <NativeSelect
                        label="Leave type"
                        name="leave_type_id"
                        value={form.data.leave_type_id}
                        onChange={(e) =>
                            form.setData('leave_type_id', e.target.value)
                        }
                        error={form.errors.leave_type_id}
                    >
                        {types.map((t) => (
                            <option key={t.id} value={t.id}>
                                {t.name}
                            </option>
                        ))}
                    </NativeSelect>
                    <Field
                        label="From"
                        type="date"
                        name="start_date"
                        required
                        value={form.data.start_date}
                        onChange={(e) =>
                            form.setData('start_date', e.target.value)
                        }
                        error={form.errors.start_date}
                    />
                    <Field
                        label="To"
                        type="date"
                        name="end_date"
                        required
                        min={form.data.start_date}
                        value={form.data.end_date}
                        onChange={(e) =>
                            form.setData('end_date', e.target.value)
                        }
                        error={form.errors.end_date}
                    />
                    <Field
                        label="Note"
                        name="reason"
                        className="sm:col-span-1"
                        value={form.data.reason}
                        onChange={(e) => form.setData('reason', e.target.value)}
                        error={form.errors.reason}
                    />
                    <div className="flex items-end">
                        <Button
                            type="submit"
                            variant="outline"
                            disabled={form.processing}
                        >
                            Record
                        </Button>
                    </div>
                </form>
                <p className="mt-2 text-xs text-muted-foreground">
                    Saved as approved leave, without the usual cap and clearance
                    checks. Weekends and holidays are not counted, and it
                    reduces the balance shown above.
                </p>
            </CardContent>
        </Card>
    );
}

function ManualMonth({
    id,
    ledger,
    defaultMonth,
    suggested,
}: {
    id: number;
    ledger: TaxProps['ledger'];
    defaultMonth: string;
    suggested: number;
}) {
    const months = ledger
        .filter((r) => r.status !== 'published')
        .map((r) => r.month);
    const form = useForm({
        month: months.includes(defaultMonth)
            ? defaultMonth
            : (months[0] ?? defaultMonth),
        amount: String(suggested),
        note: '',
    });
    if (months.length === 0) return null;

    return (
        <form
            className="space-y-3 rounded-xl border border-dashed p-4"
            onSubmit={(e) => {
                e.preventDefault();
                form.put(`/admin/employees/${id}/tax-override`, {
                    preserveScroll: true,
                    onSuccess: () => form.setData('note', ''),
                });
            }}
        >
            <p className="text-sm font-medium">Set tax by hand for one month</p>
            <p className="text-xs text-muted-foreground">
                Use this to override the calculation for a single payslip month.
                The other months recalculate around it. For a fixed amount every
                month, use "Fixed monthly tax" below instead.
            </p>
            <div className="grid gap-3 sm:grid-cols-4">
                <NativeSelect
                    label="Month"
                    name="month"
                    value={form.data.month}
                    onChange={(e) => form.setData('month', e.target.value)}
                    error={form.errors.month}
                >
                    {months.map((m) => (
                        <option key={m} value={m}>
                            {m}
                        </option>
                    ))}
                </NativeSelect>
                <Field
                    label="Tax amount"
                    type="number"
                    step="0.01"
                    min="0"
                    name="amount"
                    required
                    value={form.data.amount}
                    onChange={(e) => form.setData('amount', e.target.value)}
                    error={form.errors.amount}
                />
                <Field
                    label="Reason (optional)"
                    className="sm:col-span-2"
                    name="note"
                    value={form.data.note}
                    onChange={(e) => form.setData('note', e.target.value)}
                    error={form.errors.note}
                />
            </div>
            <Button type="submit" variant="outline" disabled={form.processing}>
                Save manual tax
            </Button>
        </form>
    );
}

function TaxCard({ id, tax }: { id: number; tax: TaxProps }) {
    const p = tax.profile;
    const form = useForm({
        fiscal_year: String(tax.fiscal_year),
        bonus: String(p.bonus),
        actual_investment: String(p.actual_investment),
        rebate_basis: p.rebate_basis,
        savings_certificate: String(p.savings_certificate),
        advance_tax_paid: String(p.advance_tax_paid),
        tax_deducted_opening: String(p.tax_deducted_opening),
        monthly_tax_override:
            p.monthly_tax_override === null
                ? ''
                : String(p.monthly_tax_override),
        notes: p.notes ?? '',
    });
    const f = (k: keyof typeof form.data) => ({
        name: k,
        value: form.data[k],
        onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
            form.setData(k, e.target.value),
        error: form.errors[k],
    });
    const m = tax.monthly;
    const a = m?.annual;

    const Row = ({
        label,
        value,
        strong,
    }: {
        label: string;
        value: React.ReactNode;
        strong?: boolean;
    }) => (
        <div
            className={`flex justify-between gap-3 ${strong ? 'border-t pt-1.5 font-semibold' : ''}`}
        >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">{value}</dd>
        </div>
    );

    return (
        <Card id="tax">
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                <CardTitle>Income tax · fiscal year {tax.label}</CardTitle>
                <div className="flex gap-1">
                    {[
                        tax.fiscal_year - 1,
                        tax.fiscal_year,
                        tax.fiscal_year + 1,
                    ].map((y) => (
                        <Button
                            key={y}
                            size="sm"
                            variant={
                                y === tax.fiscal_year ? 'default' : 'outline'
                            }
                            onClick={() =>
                                router.get(
                                    `/admin/employees/${id}`,
                                    { fy: y },
                                    { preserveScroll: true },
                                )
                            }
                        >
                            {y}-{String(y + 1).slice(2)}
                        </Button>
                    ))}
                </div>
            </CardHeader>
            <CardContent className="space-y-5">
                {!tax.rules_found && (
                    <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
                        No tax rules are set up yet, so the fixed tax in the
                        salary structure is used.{' '}
                        <Link href="/admin/tax" className="underline">
                            Set up tax rules
                        </Link>
                        .
                    </p>
                )}
                {tax.rules_found && !m && (
                    <p className="text-sm text-muted-foreground">
                        Add a salary structure above to calculate tax.
                    </p>
                )}

                {a && m && (
                    <div className="grid gap-4 lg:grid-cols-2">
                        <dl className="space-y-1.5 text-sm">
                            <Row
                                label={`Yearly salary${a.bonus ? ' + bonus' : ''}`}
                                value={money(a.total)}
                            />
                            <Row
                                label="Exempt amount"
                                value={`− ${money(a.exempt)}`}
                            />
                            <Row
                                label="A. Taxable income"
                                value={money(a.taxable)}
                                strong
                            />
                            <Row
                                label="B. Tax on slabs"
                                value={money(a.tax_before_rebate)}
                            />
                            <Row
                                label={
                                    a.rebate.assumed
                                        ? 'C. Rebate (assumed, no document yet)'
                                        : 'C. Rebate (lowest of 3% / 15% of investment / cap)'
                                }
                                value={`− ${money(a.rebate.amount)}`}
                            />
                            {a.savings_certificate > 0 && (
                                <Row
                                    label="Savings certificate (AIT)"
                                    value={`− ${money(a.savings_certificate)}`}
                                />
                            )}
                            <Row
                                label={`D. Net tax payable${a.min_tax_applied ? ' (minimum tax)' : ''}`}
                                value={money(a.net_payable)}
                                strong
                            />
                            <Row
                                label="E. Advance tax paid"
                                value={`− ${money(a.advance)}`}
                            />
                            <Row
                                label="Already deducted from payslips"
                                value={`− ${money(m.deducted_before)}`}
                            />
                            <Row
                                label={`Still owed over ${m.months_left} month(s)`}
                                value={money(m.still_owed)}
                                strong
                            />
                        </dl>
                        <div className="space-y-3">
                            <div className="rounded-xl bg-emerald-100 p-4 text-center dark:bg-emerald-950">
                                <div className="text-xs tracking-widest text-emerald-800 uppercase dark:text-emerald-300">
                                    {m.manual
                                        ? 'Manual tax this month'
                                        : m.override
                                          ? 'Fixed monthly tax'
                                          : 'Monthly TDS'}
                                </div>
                                <div className="text-3xl font-semibold text-emerald-900 tabular-nums dark:text-emerald-100">
                                    {money(m.tds)}
                                </div>
                            </div>
                            {m.credit > 0 && (
                                <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
                                    {money(m.credit)} has been deducted above
                                    what the year needs. No tax is deducted
                                    until that credit is used up.
                                </p>
                            )}
                            {m.missing_months > 0 &&
                                !m.manual &&
                                !m.override && (
                                    <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                                        An even share of the year's tax is{' '}
                                        {money(m.even_share)} a month, but{' '}
                                        {m.missing_months} earlier month(s) have
                                        no payslip, so nothing was deducted for
                                        them. Their share is spread over the{' '}
                                        {m.months_left} months left, which makes
                                        this month {money(m.calculated)}. If
                                        they were already paid, enter them under{' '}
                                        <a
                                            href="#past-pay"
                                            className="underline"
                                        >
                                            Salary already paid
                                        </a>{' '}
                                        and this month returns to about{' '}
                                        {money(m.even_share)}.
                                    </p>
                                )}
                            {a.investment_required !== null &&
                                !a.rebate.assumed &&
                                p.actual_investment < a.investment_required && (
                                    <p className="text-xs text-muted-foreground">
                                        Investment of{' '}
                                        {money(a.investment_required)} would
                                        earn the full rebate of{' '}
                                        {money(
                                            Math.min(
                                                a.rebate.by_income,
                                                a.rebate.cap,
                                            ),
                                        )}
                                        .
                                    </p>
                                )}
                            <details className="text-xs text-muted-foreground">
                                <summary className="cursor-pointer">
                                    Slab breakdown
                                </summary>
                                <table className="mt-2 w-full">
                                    <tbody>
                                        {a.slabs
                                            .filter((s) => s.income > 0)
                                            .map((s, i) => (
                                                <tr key={i}>
                                                    <td className="py-0.5">
                                                        {money(s.income)} @{' '}
                                                        {s.rate}%
                                                    </td>
                                                    <td className="text-right tabular-nums">
                                                        {money(s.tax)}
                                                    </td>
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>
                            </details>
                        </div>
                    </div>
                )}

                {m && m.extra_paid > 0 && (
                    <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900 dark:bg-blue-950 dark:text-blue-100">
                        <b>{money(m.extra_paid)}</b> has been deducted ahead of
                        an even spread ({money(m.deducted_before)} deducted,{' '}
                        {money(m.fair_share)} would have been enough so far).
                        That is taken off the {m.months_left} upcoming month(s):{' '}
                        <b>−{money(m.adjustment_per_month)}</b> each, so this
                        month is {money(m.calculated)} instead of{' '}
                        {money(m.calculated + m.adjustment_per_month)}.
                    </p>
                )}
                {m && m.extra_paid < 0 && (
                    <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
                        {money(-m.extra_paid)} less than an even spread has been
                        deducted so far; the shortfall is added across the
                        upcoming months.
                    </p>
                )}

                {tax.ledger.length > 0 && (
                    <details className="rounded-xl border p-3">
                        <summary className="cursor-pointer text-sm font-medium">
                            Month-by-month tax ledger
                        </summary>
                        <div className="mt-3 overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="text-left text-xs text-muted-foreground uppercase">
                                    <tr>
                                        <th className="py-1 pr-3">Month</th>
                                        <th className="py-1 pr-3">Status</th>
                                        <th className="py-1 pr-3 text-right">
                                            Tax
                                        </th>
                                        <th className="py-1 pr-3 text-right">
                                            Total so far
                                        </th>
                                        <th className="py-1 text-right">
                                            Even spread
                                        </th>
                                        <th />
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {tax.ledger.map((r) => (
                                        <tr
                                            key={r.month}
                                            className={
                                                r.status === 'this_month'
                                                    ? 'bg-emerald-50 dark:bg-emerald-950/40'
                                                    : ''
                                            }
                                        >
                                            <td className="py-1.5 pr-3 font-medium">
                                                {r.month}
                                            </td>
                                            <td className="py-1.5 pr-3 text-xs text-muted-foreground capitalize">
                                                {r.status.replace('_', ' ')}
                                                {r.manual && ' · manual'}
                                                {r.note && ` (${r.note})`}
                                            </td>
                                            <td className="py-1.5 pr-3 text-right tabular-nums">
                                                {money(r.amount)}
                                            </td>
                                            <td className="py-1.5 pr-3 text-right tabular-nums">
                                                {money(r.cumulative)}
                                            </td>
                                            <td className="py-1.5 text-right text-muted-foreground tabular-nums">
                                                {money(r.even_cumulative)}
                                            </td>
                                            <td className="py-1.5 pl-2 text-right">
                                                {r.manual &&
                                                    r.status !==
                                                        'published' && (
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            onClick={() =>
                                                                router.delete(
                                                                    `/admin/employees/${id}/tax-override/${r.month}`,
                                                                    {
                                                                        preserveScroll: true,
                                                                    },
                                                                )
                                                            }
                                                        >
                                                            Clear
                                                        </Button>
                                                    )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">
                            Upcoming months show what the calculation would
                            deduct today. The last "Total so far" equals the
                            year's tax.
                        </p>
                    </details>
                )}

                <ManualMonth
                    id={id}
                    ledger={tax.ledger}
                    defaultMonth={tax.month}
                    suggested={m?.calculated ?? 0}
                />

                <form
                    className="space-y-3 rounded-xl bg-muted/40 p-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.put(`/admin/employees/${id}/tax-profile`, {
                            preserveScroll: true,
                        });
                    }}
                >
                    <p className="text-sm font-medium">
                        Documents &amp; adjustments for {tax.label}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        When a rebate document or other figure changes, enter it
                        here. Tax is recalculated for the whole year and
                        anything already deducted is taken off what remains, so
                        overpaid tax is adjusted from upcoming months.
                        {tax.gender
                            ? ''
                            : ' Gender is not set on this employee, so the male rules are used.'}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                        <Field
                            label="Yearly bonus"
                            type="number"
                            step="0.01"
                            min="0"
                            {...f('bonus')}
                        />
                        <Field
                            label="Actual investment (with proof)"
                            type="number"
                            step="0.01"
                            min="0"
                            {...f('actual_investment')}
                        />
                        <NativeSelect
                            label="Rebate until proof arrives"
                            name="rebate_basis"
                            value={form.data.rebate_basis}
                            onChange={(e) =>
                                form.setData('rebate_basis', e.target.value)
                            }
                            error={form.errors.rebate_basis}
                        >
                            <option value="documented">
                                No rebate (deduct more, adjust later)
                            </option>
                            <option value="assumed">Assume full rebate</option>
                        </NativeSelect>
                        <Field
                            label="Savings certificate (AIT)"
                            type="number"
                            step="0.01"
                            min="0"
                            {...f('savings_certificate')}
                        />
                        <Field
                            label="Advance tax paid"
                            type="number"
                            step="0.01"
                            min="0"
                            {...f('advance_tax_paid')}
                        />
                        <Field
                            label="Tax deducted before this system"
                            type="number"
                            step="0.01"
                            min="0"
                            {...f('tax_deducted_opening')}
                        />
                        <Field
                            label="Fixed monthly tax (optional)"
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="Overrides the calculation"
                            {...f('monthly_tax_override')}
                        />
                        <Field
                            label="Note"
                            className="sm:col-span-2"
                            {...f('notes')}
                        />
                    </div>
                    <Button type="submit" disabled={form.processing}>
                        Save tax details
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}

export default function ShowEmployee({
    pastPay,
    leaveTypes,
    leaveYear,
    leaveBalances,
    tax,
    employee,
    salary,
    salaryHistory,
    increments,
    promotions,
    assets,
    attendance,
}: Props) {
    const base = `/admin/employees/${employee.id}`;

    return (
        <>
            <Head title={employee.name} />
            <Page>
                <PageTitle
                    title={employee.name}
                    description={`${employee.designation ?? 'No designation'} · ${employee.email}`}
                    action={
                        <div className="flex gap-2">
                            <Button asChild variant="outline" size="sm">
                                <Link href={`/attendance?user=${employee.id}`}>
                                    Attendance
                                </Link>
                            </Button>
                            <Button asChild variant="outline" size="sm">
                                <Link href={`/payslip?user=${employee.id}`}>
                                    Payslip
                                </Link>
                            </Button>
                        </div>
                    }
                />

                <Card>
                    <CardHeader>
                        <CardTitle>Details</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <EmployeeForm
                            employee={employee}
                            action={base}
                            method="patch"
                        />
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Leave entitlement {leaveYear}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <p className="text-sm text-muted-foreground">
                            Worked out from the joining date
                            {employee.joining_date
                                ? ` (${fmtDate(employee.joining_date)})`
                                : ' (not set, so the full year applies)'}{' '}
                            and each leave type's rules.
                        </p>
                        <Table
                            head={[
                                'Leave type',
                                'Standard',
                                'This employee',
                                'Used',
                                'Pending',
                                'Left',
                            ]}
                        >
                            {leaveBalances.map((b) => (
                                <tr key={b.id}>
                                    <td className="px-3 py-2">
                                        <div className="font-medium">
                                            {b.name}
                                        </div>
                                        {b.prorate_note && (
                                            <div className="text-xs text-indigo-600 dark:text-indigo-400">
                                                {b.prorate_note}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-3 py-2">
                                        {b.full_total ?? '∞'}
                                    </td>
                                    <td className="px-3 py-2 font-medium">
                                        {b.total ?? '∞'}
                                        {b.prorated && (
                                            <span className="ml-1 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800 uppercase dark:bg-indigo-950 dark:text-indigo-200">
                                                pro-rated
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-3 py-2">{b.used}</td>
                                    <td className="px-3 py-2">{b.pending}</td>
                                    <td className="px-3 py-2 font-medium">
                                        {b.left ?? '∞'}
                                    </td>
                                </tr>
                            ))}
                        </Table>
                    </CardContent>
                </Card>

                <PastPayCard
                    key={pastPay.months.map((m) => m.month).join()}
                    id={employee.id}
                    data={pastPay}
                />

                <PastLeaveCard id={employee.id} types={leaveTypes} />

                <Card>
                    <CardHeader>
                        <CardTitle>Salary structure</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                            Saving adds a new structure from the effective date;
                            earlier months keep their old pay. Daily salary =
                            gross ÷ days in the month; unpaid absences earn
                            nothing. Income tax is calculated automatically (see
                            the tax section below).
                        </p>
                        <SalaryForm
                            key={salary?.id ?? 'none'}
                            id={employee.id}
                            salary={salary}
                        />
                        {salaryHistory.length > 0 && (
                            <Table
                                head={[
                                    'From',
                                    'Basic',
                                    'House rent',
                                    'Medical',
                                    'Transport',
                                    'Other',
                                    'Other ded.',
                                ]}
                            >
                                {salaryHistory.map((s) => (
                                    <tr key={s.id}>
                                        <td className="px-3 py-2">
                                            {fmtDate(s.effective_from)}
                                        </td>
                                        {[
                                            s.basic,
                                            s.house_rent,
                                            s.medical,
                                            s.transport,
                                            s.other_allowance,
                                            s.other_deduction,
                                        ].map((v, i) => (
                                            <td
                                                key={i}
                                                className="px-3 py-2 tabular-nums"
                                            >
                                                {money(v)}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </Table>
                        )}
                    </CardContent>
                </Card>

                <TaxCard
                    key={`${tax.fiscal_year}-${JSON.stringify(tax.profile)}`}
                    id={employee.id}
                    tax={tax}
                />

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Increments</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ul className="space-y-1 text-sm">
                                {increments.map((i) => (
                                    <li key={i.id}>
                                        {fmtDate(i.effective_date)} ·{' '}
                                        {money(i.previous_salary)} →{' '}
                                        <b>{money(i.new_salary)}</b>{' '}
                                        {i.note && `· ${i.note}`}
                                    </li>
                                ))}
                                {increments.length === 0 && (
                                    <li className="text-muted-foreground">
                                        None yet.
                                    </li>
                                )}
                            </ul>
                            <MiniForm
                                url={`${base}/increments`}
                                initial={{
                                    effective_date: today(),
                                    new_salary: '',
                                    note: '',
                                }}
                                button="Add increment"
                            >
                                {(f) => (
                                    <>
                                        <Field
                                            label="Effective date"
                                            type="date"
                                            required
                                            {...f('effective_date')}
                                        />
                                        <Field
                                            label="New gross salary"
                                            type="number"
                                            step="0.01"
                                            required
                                            {...f('new_salary')}
                                        />
                                        <Field label="Note" {...f('note')} />
                                    </>
                                )}
                            </MiniForm>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>Promotions</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ul className="space-y-1 text-sm">
                                {promotions.map((p) => (
                                    <li key={p.id}>
                                        {fmtDate(p.effective_date)} ·{' '}
                                        {p.from_designation ?? '—'} →{' '}
                                        <b>{p.to_designation}</b>{' '}
                                        {p.note && `· ${p.note}`}
                                    </li>
                                ))}
                                {promotions.length === 0 && (
                                    <li className="text-muted-foreground">
                                        None yet.
                                    </li>
                                )}
                            </ul>
                            <MiniForm
                                url={`${base}/promotions`}
                                initial={{
                                    effective_date: today(),
                                    to_designation: '',
                                    note: '',
                                }}
                                button="Promote"
                            >
                                {(f) => (
                                    <>
                                        <Field
                                            label="Effective date"
                                            type="date"
                                            required
                                            {...f('effective_date')}
                                        />
                                        <Field
                                            label="New designation"
                                            required
                                            {...f('to_designation')}
                                        />
                                        <Field label="Note" {...f('note')} />
                                    </>
                                )}
                            </MiniForm>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>Devices &amp; facilities</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ul className="space-y-1 text-sm">
                                {assets.map((a) => (
                                    <li
                                        key={a.id}
                                        className="flex items-center justify-between gap-2"
                                    >
                                        <span>
                                            <StatusBadge status={a.category} />{' '}
                                            {a.name}{' '}
                                            {a.identifier && (
                                                <span className="text-muted-foreground">
                                                    ({a.identifier})
                                                </span>
                                            )}
                                        </span>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() =>
                                                ask('Remove this asset?', () =>
                                                    router.delete(
                                                        `/admin/assets/${a.id}`,
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    ),
                                                )
                                            }
                                        >
                                            Remove
                                        </Button>
                                    </li>
                                ))}
                                {assets.length === 0 && (
                                    <li className="text-muted-foreground">
                                        Nothing assigned.
                                    </li>
                                )}
                            </ul>
                            <MiniForm
                                url={`${base}/assets`}
                                initial={{
                                    category: 'device',
                                    name: '',
                                    identifier: '',
                                    assigned_on: today(),
                                }}
                                button="Assign"
                            >
                                {(f) => (
                                    <>
                                        <NativeSelect
                                            label="Category"
                                            {...f('category')}
                                        >
                                            <option value="device">
                                                Device
                                            </option>
                                            <option value="facility">
                                                Facility
                                            </option>
                                        </NativeSelect>
                                        <Field
                                            label="Name"
                                            required
                                            {...f('name')}
                                        />
                                        <Field
                                            label="Serial / tag"
                                            {...f('identifier')}
                                        />
                                        <Field
                                            label="Assigned on"
                                            type="date"
                                            {...f('assigned_on')}
                                        />
                                    </>
                                )}
                            </MiniForm>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>Manual attendance</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ul className="space-y-1 text-sm">
                                {attendance.map((a) => (
                                    <li
                                        key={a.id}
                                        className="flex items-center justify-between gap-2"
                                    >
                                        <span>
                                            <StatusBadge status={a.source} />{' '}
                                            {fmtDate(a.date)} ·{' '}
                                            {a.check_in ?? '--:--'} →{' '}
                                            {a.check_out ?? '--:--'}
                                        </span>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() =>
                                                ask('Remove this entry?', () =>
                                                    router.delete(
                                                        `/admin/attendance/${a.id}`,
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    ),
                                                )
                                            }
                                        >
                                            Remove
                                        </Button>
                                    </li>
                                ))}
                                {attendance.length === 0 && (
                                    <li className="text-muted-foreground">
                                        No entries.
                                    </li>
                                )}
                            </ul>
                            <MiniForm
                                url={`${base}/attendance`}
                                initial={{
                                    date: today(),
                                    check_in: '',
                                    check_out: '',
                                    note: '',
                                }}
                                button="Add entry"
                            >
                                {(f) => (
                                    <>
                                        <Field
                                            label="Date"
                                            type="date"
                                            required
                                            {...f('date')}
                                        />
                                        <Field
                                            label="Check in"
                                            type="time"
                                            {...f('check_in')}
                                        />
                                        <Field
                                            label="Check out"
                                            type="time"
                                            {...f('check_out')}
                                        />
                                        <Field label="Note" {...f('note')} />
                                    </>
                                )}
                            </MiniForm>
                        </CardContent>
                    </Card>
                </div>
            </Page>
        </>
    );
}

ShowEmployee.layout = {
    breadcrumbs: [{ title: 'Employees', href: '/employees' }],
};
