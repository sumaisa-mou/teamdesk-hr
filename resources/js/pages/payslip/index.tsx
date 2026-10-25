import { Head, Link } from '@inertiajs/react';
import { Download, FileText } from 'lucide-react';
import { SalaryBreakdown } from '@/components/hr/salary-breakdown';
import type { SalaryCurrent } from '@/components/hr/salary-breakdown';
import { Empty, Page, PageTitle, fmtDate, money } from '@/components/hr/ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Props = {
    employee: {
        id: number;
        name: string;
        employee_code: string | null;
        designation: string | null;
    };
    current: SalaryCurrent | null;
    payslips: {
        id: number;
        month: string;
        gross: number;
        deductions: number;
        net: number;
        published_at: string;
    }[];
    challans: {
        id: number;
        title: string;
        month: string | null;
        original_name: string;
        size: number;
        uploaded_at: string;
    }[];
};

const monthLabel = (m: string) =>
    new Date(m + '-01T00:00:00').toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
    });
const kb = (n: number) =>
    n > 1048576
        ? `${(n / 1048576).toFixed(1)} MB`
        : `${Math.max(1, Math.round(n / 1024))} KB`;

const PdfIcon = ({ tone }: { tone: 'indigo' | 'amber' }) => (
    <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tone === 'indigo' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'}`}
    >
        <FileText className="size-4" />
    </span>
);

export default function PayslipIndex({
    employee,
    current,
    payslips,
    challans,
}: Props) {
    return (
        <>
            <Head title="Payslip" />
            <Page>
                <PageTitle
                    title="Payslip"
                    description={`${employee.name}${employee.employee_code ? ` · ${employee.employee_code}` : ''}${employee.designation ? ` · ${employee.designation}` : ''}`}
                />

                <Card>
                    <CardHeader>
                        <CardTitle>Current salary breakdown</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <SalaryBreakdown current={current} />
                    </CardContent>
                </Card>

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Monthly payslips</CardTitle>
                            <p className="text-xs text-muted-foreground">
                                Provided by HR
                            </p>
                        </CardHeader>
                        <CardContent>
                            {payslips.length === 0 ? (
                                <Empty>
                                    No payslip has been issued yet. HR publishes
                                    them after each month closes.
                                </Empty>
                            ) : (
                                <ul className="divide-y rounded-lg border">
                                    {payslips.map((p) => (
                                        <li
                                            key={p.id}
                                            className="flex items-center gap-3 px-3 py-2.5 text-sm"
                                        >
                                            <PdfIcon tone="indigo" />
                                            <div className="min-w-0 flex-1">
                                                <div className="truncate font-medium">
                                                    {monthLabel(p.month)}
                                                </div>
                                                <div className="truncate text-xs text-muted-foreground">
                                                    payslip-{p.month}.pdf · net{' '}
                                                    {money(p.net)} · issued{' '}
                                                    {fmtDate(p.published_at)}
                                                </div>
                                            </div>
                                            <Button
                                                asChild
                                                size="sm"
                                                variant="ghost"
                                            >
                                                <Link href={`/payslip/${p.id}`}>
                                                    View
                                                </Link>
                                            </Button>
                                            <Button
                                                asChild
                                                size="sm"
                                                variant="outline"
                                            >
                                                <a
                                                    href={`/payslip/${p.id}/pdf`}
                                                >
                                                    <Download /> PDF
                                                </a>
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Challan copies</CardTitle>
                            <p className="text-xs text-muted-foreground">
                                Uploaded by admin
                            </p>
                        </CardHeader>
                        <CardContent>
                            {challans.length === 0 ? (
                                <Empty>No challan copies uploaded yet.</Empty>
                            ) : (
                                <ul className="divide-y rounded-lg border">
                                    {challans.map((c) => (
                                        <li
                                            key={c.id}
                                            className="flex items-center gap-3 px-3 py-2.5 text-sm"
                                        >
                                            <PdfIcon tone="amber" />
                                            <div className="min-w-0 flex-1">
                                                <div className="truncate font-medium">
                                                    {c.title}
                                                    {c.month &&
                                                        ` · ${monthLabel(c.month)}`}
                                                </div>
                                                <div className="truncate text-xs text-muted-foreground">
                                                    {c.original_name} ·{' '}
                                                    {kb(c.size)} · uploaded{' '}
                                                    {fmtDate(c.uploaded_at)}
                                                </div>
                                            </div>
                                            <Button
                                                asChild
                                                size="sm"
                                                variant="outline"
                                            >
                                                <a href={`/challans/${c.id}`}>
                                                    <Download /> Download
                                                </a>
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </Page>
        </>
    );
}

PayslipIndex.layout = { breadcrumbs: [{ title: 'Payslip', href: '/payslip' }] };
