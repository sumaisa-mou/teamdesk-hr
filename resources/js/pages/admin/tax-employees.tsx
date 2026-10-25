import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Field, MonthNav, Page, PageTitle, money } from '@/components/hr/ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

type Row = {
    id: number;
    name: string;
    employee_code: string | null;
    gender: string | null;
    rules: string | null;
    has_salary: boolean;
    published: boolean;
    investment: number;
    tax: null | {
        annual_tax: number;
        taxable: number;
        rebate: number;
        rebate_assumed: boolean;
        tds: number;
        calculated: number;
        manual: boolean;
        manual_note: string | null;
        fixed: boolean;
        deducted_before: number;
        still_owed: number;
        extra_paid: number;
        adjustment_per_month: number;
        credit: number;
        missing_months: number;
        months_left: number;
    };
};

const Chip = ({
    children,
    tone,
}: {
    children: React.ReactNode;
    tone: string;
}) => (
    <span
        className={cn(
            'inline-block rounded-full px-2 py-0.5 text-[11px] font-medium',
            tone,
        )}
    >
        {children}
    </span>
);
const TONES = {
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
    violet: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
    blue: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
    rose: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
    grey: 'bg-muted text-muted-foreground',
    green: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
};

function ManualDialog({
    row,
    month,
    onClose,
}: {
    row: Row;
    month: string;
    onClose: () => void;
}) {
    const t = row.tax!;
    const form = useForm({
        month,
        amount: String(t.manual ? t.tds : t.calculated),
        note: t.manual_note ?? '',
    });

    return (
        <Dialog open onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>Manual tax · {row.name}</DialogTitle>
                    <DialogDescription>
                        Set the tax for {month} by hand. The calculation
                        suggests {money(t.calculated)}. Later months recalculate
                        around what is actually deducted.
                    </DialogDescription>
                </DialogHeader>
                <form
                    className="grid gap-3"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.put(`/admin/employees/${row.id}/tax-override`, {
                            preserveScroll: true,
                            onSuccess: onClose,
                        });
                    }}
                >
                    <Field
                        label="Tax for this month"
                        name="amount"
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={form.data.amount}
                        onChange={(e) => form.setData('amount', e.target.value)}
                        error={form.errors.amount}
                    />
                    <Field
                        label="Reason (optional)"
                        name="note"
                        value={form.data.note}
                        onChange={(e) => form.setData('note', e.target.value)}
                        error={form.errors.note}
                    />
                    {row.published && (
                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-100">
                            This month's payslip is already published.
                            Regenerate it on the Payslips page after saving.
                        </p>
                    )}
                    <div className="flex items-center justify-between gap-2">
                        {t.manual ? (
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() =>
                                    router.delete(
                                        `/admin/employees/${row.id}/tax-override/${month}`,
                                        {
                                            preserveScroll: true,
                                            onSuccess: onClose,
                                        },
                                    )
                                }
                            >
                                Back to calculated
                            </Button>
                        ) : (
                            <span />
                        )}
                        <div className="flex gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={onClose}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                Save
                            </Button>
                        </div>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export default function TaxEmployees({
    month,
    label,
    rows,
}: {
    month: string;
    label: string;
    rows: Row[];
}) {
    const [editing, setEditing] = useState<Row | null>(null);
    const [q, setQ] = useState('');
    const shown = rows.filter((r) =>
        `${r.name} ${r.employee_code ?? ''}`
            .toLowerCase()
            .includes(q.toLowerCase()),
    );
    const total = rows.reduce((a, r) => a + (r.tax?.tds ?? 0), 0);
    const manual = rows.filter((r) => r.tax?.manual).length;
    const credit = rows.filter(
        (r) => (r.tax?.credit ?? 0) > 0 || (r.tax?.extra_paid ?? 0) > 0,
    ).length;

    return (
        <>
            <Head title="Employee tax" />
            <Page>
                <PageTitle
                    title="Employee tax"
                    description={`Each person's tax for fiscal year ${label}, from their own salary, rebate documents and what has already been deducted.`}
                    action={
                        <div className="flex items-center gap-2">
                            <Button asChild size="sm" variant="outline">
                                <Link href="/admin/tax">Tax rules</Link>
                            </Button>
                            <MonthNav
                                month={month}
                                onChange={(m) =>
                                    router.get('/admin/tax/employees', {
                                        month: m,
                                    })
                                }
                            />
                        </div>
                    }
                />

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {[
                        ['Tax to deduct this month', money(total)],
                        ['Employees', rows.length],
                        ['Set by hand', manual],
                        ['Paid ahead / credit', credit],
                    ].map(([label, value]) => (
                        <div
                            key={label as string}
                            className="rounded-xl border bg-card p-3 text-center shadow-sm"
                        >
                            <div className="text-xl font-semibold tabular-nums">
                                {value}
                            </div>
                            <div className="text-xs text-muted-foreground">
                                {label}
                            </div>
                        </div>
                    ))}
                </div>

                <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search employee…"
                    className="h-9 w-full max-w-sm rounded-md border bg-transparent px-3 text-sm"
                />

                <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
                    <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-left text-xs text-muted-foreground uppercase">
                            <tr>
                                <th className="px-3 py-2 font-medium">
                                    Employee
                                </th>
                                <th className="px-3 py-2 text-right font-medium">
                                    Tax for year
                                </th>
                                <th className="px-3 py-2 text-right font-medium">
                                    Deducted so far
                                </th>
                                <th className="px-3 py-2 text-right font-medium">
                                    Still owed
                                </th>
                                <th className="px-3 py-2 text-right font-medium">
                                    This month
                                </th>
                                <th className="px-3 py-2 font-medium">
                                    Situation
                                </th>
                                <th className="px-3 py-2" />
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {shown.map((r) => {
                                const t = r.tax;
                                return (
                                    <tr key={r.id} className="align-top">
                                        <td className="px-3 py-2.5">
                                            <Link
                                                href={`/admin/employees/${r.id}`}
                                                className="font-medium hover:underline"
                                            >
                                                {r.name}
                                            </Link>
                                            <div className="text-xs text-muted-foreground">
                                                {r.employee_code} ·{' '}
                                                {r.rules
                                                    ? `${r.rules} rules`
                                                    : 'no rules'}
                                            </div>
                                        </td>
                                        {t ? (
                                            <>
                                                <td className="px-3 py-2.5 text-right tabular-nums">
                                                    {money(t.annual_tax)}
                                                </td>
                                                <td className="px-3 py-2.5 text-right tabular-nums">
                                                    {money(t.deducted_before)}
                                                </td>
                                                <td
                                                    className={cn(
                                                        'px-3 py-2.5 text-right tabular-nums',
                                                        t.still_owed < 0 &&
                                                            'text-blue-600 dark:text-blue-400',
                                                    )}
                                                >
                                                    {money(t.still_owed)}
                                                </td>
                                                <td className="px-3 py-2.5 text-right">
                                                    <div className="font-semibold tabular-nums">
                                                        {money(t.tds)}
                                                    </div>
                                                    {t.tds !== t.calculated && (
                                                        <div className="text-[11px] text-muted-foreground">
                                                            calc{' '}
                                                            {money(
                                                                t.calculated,
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <div className="flex flex-wrap gap-1">
                                                        {t.manual && (
                                                            <Chip
                                                                tone={
                                                                    TONES.amber
                                                                }
                                                            >
                                                                Manual
                                                                {t.manual_note
                                                                    ? ` · ${t.manual_note}`
                                                                    : ''}
                                                            </Chip>
                                                        )}
                                                        {t.fixed && (
                                                            <Chip
                                                                tone={
                                                                    TONES.violet
                                                                }
                                                            >
                                                                Fixed monthly
                                                            </Chip>
                                                        )}
                                                        {t.extra_paid > 0 && (
                                                            <Chip
                                                                tone={
                                                                    TONES.blue
                                                                }
                                                            >
                                                                Paid{' '}
                                                                {money(
                                                                    t.extra_paid,
                                                                )}{' '}
                                                                ahead
                                                                {t.adjustment_per_month >
                                                                    0 &&
                                                                    ` · −${money(t.adjustment_per_month)}/mo`}
                                                            </Chip>
                                                        )}
                                                        {t.credit > 0 && (
                                                            <Chip
                                                                tone={
                                                                    TONES.blue
                                                                }
                                                            >
                                                                Credit{' '}
                                                                {money(
                                                                    t.credit,
                                                                )}
                                                            </Chip>
                                                        )}
                                                        {!t.rebate_assumed &&
                                                            r.investment ===
                                                                0 && (
                                                                <Chip
                                                                    tone={
                                                                        TONES.rose
                                                                    }
                                                                >
                                                                    No rebate
                                                                    proof
                                                                </Chip>
                                                            )}
                                                        {t.rebate_assumed && (
                                                            <Chip
                                                                tone={
                                                                    TONES.grey
                                                                }
                                                            >
                                                                Rebate assumed
                                                            </Chip>
                                                        )}
                                                        {t.missing_months >
                                                            0 && (
                                                            <Chip
                                                                tone={
                                                                    TONES.grey
                                                                }
                                                            >
                                                                {
                                                                    t.missing_months
                                                                }{' '}
                                                                month(s)
                                                                unpublished
                                                            </Chip>
                                                        )}
                                                        {r.published && (
                                                            <Chip
                                                                tone={
                                                                    TONES.green
                                                                }
                                                            >
                                                                Payslip
                                                                published
                                                            </Chip>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <div className="flex justify-end gap-1">
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() =>
                                                                setEditing(r)
                                                            }
                                                        >
                                                            Set manual
                                                        </Button>
                                                        <Button
                                                            asChild
                                                            size="sm"
                                                            variant="ghost"
                                                        >
                                                            <Link
                                                                href={`/admin/employees/${r.id}#tax`}
                                                            >
                                                                Edit tax
                                                            </Link>
                                                        </Button>
                                                    </div>
                                                </td>
                                            </>
                                        ) : (
                                            <td
                                                colSpan={6}
                                                className="px-3 py-2.5 text-muted-foreground"
                                            >
                                                {!r.has_salary
                                                    ? 'No salary structure yet. '
                                                    : 'No tax rules for this year. '}
                                                <Link
                                                    href={
                                                        !r.has_salary
                                                            ? `/admin/employees/${r.id}`
                                                            : '/admin/tax'
                                                    }
                                                    className="underline"
                                                >
                                                    {!r.has_salary
                                                        ? 'Add salary'
                                                        : 'Set rules'}
                                                </Link>
                                            </td>
                                        )}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
                <p className="text-xs text-muted-foreground">
                    Tax is always: the year's tax, minus advance tax and what
                    was already deducted, spread over the months left. Anything
                    paid ahead comes off the upcoming months automatically.
                </p>
            </Page>
            {editing && editing.tax && (
                <ManualDialog
                    key={editing.id}
                    row={editing}
                    month={month}
                    onClose={() => setEditing(null)}
                />
            )}
        </>
    );
}

TaxEmployees.layout = {
    breadcrumbs: [{ title: 'Employee tax', href: '/admin/tax/employees' }],
};
