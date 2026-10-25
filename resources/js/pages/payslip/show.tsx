import { Head, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Empty,
    Page,
    PageTitle,
    StatusBadge,
    Table,
    fmtDate,
    money,
} from '@/components/hr/ui';

type Day = {
    date: string;
    weekday: string;
    status: string;
    check_in: string | null;
    check_out: string | null;
    amount: number;
};
type Props = {
    employee: {
        id: number;
        name: string;
        employee_code: string | null;
        designation: string | null;
        department: string | null;
    };
    published_at: string;
    payslip: {
        imported?: boolean;
        tax?: {
            tds: number;
            label: string;
            override: boolean;
            manual?: boolean;
            manual_note?: string | null;
            extra_paid?: number;
            adjustment_per_month?: number;
            deducted_before: number;
            after_this_month: number;
            credit: number;
            months_left: number;
            missing_months: number;
            annual: {
                salary: number;
                bonus: number;
                exempt: number;
                taxable: number;
                tax_before_rebate: number;
                rebate: { amount: number; assumed: boolean };
                net_payable: number;
                advance: number;
            };
        } | null;
        month: string;
        structure: Record<string, number> | null;
        per_day?: number;
        days: Day[];
        totals: {
            gross: number;
            earned: number;
            absence_deduction: number;
            fixed_deductions: number;
            net: number;
            absent_days: number;
        } | null;
    };
};

const LABELS: Record<string, string> = {
    basic: 'Basic',
    house_rent: 'House rent',
    medical: 'Medical',
    transport: 'Transport',
    other_allowance: 'Other allowance',
    tax: 'Tax',
    other_deduction: 'Other deduction',
};

export default function PayslipShow({
    employee,
    payslip,
    published_at,
}: Props) {
    const { structure, totals } = payslip;

    return (
        <>
            <Head title="Payslip" />
            <Page>
                <PageTitle
                    title={`Payslip · ${new Date(payslip.month + '-01T00:00:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}`}
                    description={`${employee.name}${employee.employee_code ? ` · ${employee.employee_code}` : ''}${employee.designation ? ` · ${employee.designation}` : ''} · issued ${fmtDate(published_at)}`}
                    action={
                        <div className="flex items-center gap-2 print:hidden">
                            <Button asChild variant="outline" size="sm">
                                <Link href={`/payslip?user=${employee.id}`}>
                                    ← All payslips
                                </Link>
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => window.print()}
                            >
                                Print
                            </Button>
                        </div>
                    }
                />

                {!structure || !totals ? (
                    <Empty>
                        No salary structure has been set for this month. Please
                        contact HR.
                    </Empty>
                ) : (
                    <>
                        <div className="grid gap-4 md:grid-cols-2">
                            <Card>
                                <CardHeader>
                                    <CardTitle>
                                        Salary structure (monthly)
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <dl className="space-y-1 text-sm">
                                        {Object.entries(structure).map(
                                            ([k, v]) => (
                                                <div
                                                    key={k}
                                                    className="flex justify-between"
                                                >
                                                    <dt className="text-muted-foreground">
                                                        {LABELS[k] ?? k}
                                                    </dt>
                                                    <dd className="tabular-nums">
                                                        {money(v)}
                                                    </dd>
                                                </div>
                                            ),
                                        )}
                                    </dl>
                                </CardContent>
                            </Card>
                            <Card>
                                <CardHeader>
                                    <CardTitle>Summary</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <dl className="space-y-1 text-sm">
                                        <div className="flex justify-between">
                                            <dt className="text-muted-foreground">
                                                Gross salary
                                            </dt>
                                            <dd className="tabular-nums">
                                                {money(totals.gross)}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-muted-foreground">
                                                {payslip.imported
                                                    ? 'Entered by HR'
                                                    : 'Per day'}
                                            </dt>
                                            <dd className="tabular-nums">
                                                {payslip.imported
                                                    ? 'paid before this system'
                                                    : money(payslip.per_day)}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-muted-foreground">
                                                Absent / unpaid days (
                                                {totals.absent_days} absent)
                                            </dt>
                                            <dd className="text-red-600 tabular-nums dark:text-red-400">
                                                −{' '}
                                                {money(
                                                    totals.absence_deduction,
                                                )}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-muted-foreground">
                                                Income tax &amp; other
                                                deductions
                                            </dt>
                                            <dd className="text-red-600 tabular-nums dark:text-red-400">
                                                −{' '}
                                                {money(totals.fixed_deductions)}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between border-t pt-2 text-base font-semibold">
                                            <dt>Net pay</dt>
                                            <dd className="tabular-nums">
                                                {money(totals.net)}
                                            </dd>
                                        </div>
                                    </dl>
                                </CardContent>
                            </Card>
                        </div>

                        {payslip.tax && (
                            <Card>
                                <CardHeader>
                                    <CardTitle>
                                        Income tax · fiscal year{' '}
                                        {payslip.tax.label}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <dl className="grid gap-x-8 gap-y-1.5 text-sm md:grid-cols-2">
                                        <div className="flex justify-between">
                                            <dt className="text-muted-foreground">
                                                Taxable income for the year
                                            </dt>
                                            <dd className="tabular-nums">
                                                {money(
                                                    payslip.tax.annual.taxable,
                                                )}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-muted-foreground">
                                                Tax on slabs
                                            </dt>
                                            <dd className="tabular-nums">
                                                {money(
                                                    payslip.tax.annual
                                                        .tax_before_rebate,
                                                )}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-muted-foreground">
                                                Rebate
                                                {payslip.tax.annual.rebate
                                                    .assumed
                                                    ? ' (assumed)'
                                                    : ''}
                                            </dt>
                                            <dd className="tabular-nums">
                                                −{' '}
                                                {money(
                                                    payslip.tax.annual.rebate
                                                        .amount,
                                                )}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between font-medium">
                                            <dt>Tax for the year</dt>
                                            <dd className="tabular-nums">
                                                {money(
                                                    payslip.tax.annual
                                                        .net_payable,
                                                )}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-muted-foreground">
                                                Advance tax paid
                                            </dt>
                                            <dd className="tabular-nums">
                                                −{' '}
                                                {money(
                                                    payslip.tax.annual.advance,
                                                )}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-muted-foreground">
                                                Already deducted in earlier
                                                months
                                            </dt>
                                            <dd className="tabular-nums">
                                                −{' '}
                                                {money(
                                                    payslip.tax.deducted_before,
                                                )}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between border-t pt-1.5 font-semibold md:col-span-2">
                                            <dt>
                                                {payslip.tax.manual
                                                    ? `Tax set by HR for this month${payslip.tax.manual_note ? ` (${payslip.tax.manual_note})` : ''}`
                                                    : payslip.tax.override
                                                      ? 'Fixed tax deducted this month'
                                                      : 'Tax deducted this month'}
                                            </dt>
                                            <dd className="tabular-nums">
                                                {money(payslip.tax.tds)}
                                            </dd>
                                        </div>
                                    </dl>
                                    {(payslip.tax.extra_paid ?? 0) > 0 && (
                                        <p className="mt-2 text-xs text-blue-700 dark:text-blue-300">
                                            Earlier months took{' '}
                                            {money(payslip.tax.extra_paid)} more
                                            than an even spread, so about{' '}
                                            {money(
                                                payslip.tax
                                                    .adjustment_per_month,
                                            )}{' '}
                                            is taken off each remaining month.
                                        </p>
                                    )}
                                    <p className="mt-2 text-xs text-muted-foreground">
                                        {payslip.tax.credit > 0
                                            ? `You have paid ${money(payslip.tax.credit)} more than this year's tax, so nothing is deducted until it is used up.`
                                            : `${money(Math.max(0, payslip.tax.after_this_month))} still to be deducted over the remaining ${Math.max(0, payslip.tax.months_left - 1)} month(s).`}
                                    </p>
                                </CardContent>
                            </Card>
                        )}

                        {payslip.imported ? (
                            <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
                                This month was paid before the HR system, so
                                there is no daily breakdown. HR entered the
                                amounts that were paid.
                            </p>
                        ) : (
                            <>
                                <h2 className="font-semibold">
                                    Daily breakdown
                                </h2>
                                <Table
                                    head={[
                                        'Date',
                                        'Day',
                                        'Status',
                                        'In',
                                        'Out',
                                        'Earned',
                                    ]}
                                >
                                    {payslip.days.map((d) => (
                                        <tr key={d.date}>
                                            <td className="px-3 py-1.5">
                                                {fmtDate(d.date)}
                                            </td>
                                            <td className="px-3 py-1.5 text-muted-foreground">
                                                {d.weekday}
                                            </td>
                                            <td className="px-3 py-1.5">
                                                <StatusBadge
                                                    status={d.status}
                                                />
                                            </td>
                                            <td className="px-3 py-1.5 tabular-nums">
                                                {d.check_in ?? '—'}
                                            </td>
                                            <td className="px-3 py-1.5 tabular-nums">
                                                {d.check_out ?? '—'}
                                            </td>
                                            <td className="px-3 py-1.5 tabular-nums">
                                                {money(d.amount)}
                                            </td>
                                        </tr>
                                    ))}
                                </Table>
                            </>
                        )}
                    </>
                )}
            </Page>
        </>
    );
}

PayslipShow.layout = { breadcrumbs: [{ title: 'Payslip', href: '/payslip' }] };
