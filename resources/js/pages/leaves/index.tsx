import { Head, router } from '@inertiajs/react';
import { ApplyLeaveDialog } from '@/components/hr/apply-leave-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Empty,
    Page,
    PageTitle,
    StatusBadge,
    Table,
    fmtDate,
} from '@/components/hr/ui';

type Balance = {
    id: number;
    name: string;
    total: number | null;
    full_total: number | null;
    prorated: boolean;
    prorate_note: string | null;
    used: number;
    pending: number;
    left: number | null;
    medical_after_days: number | null;
    requires_clearance: boolean;
    rules: string[];
};
type Leave = {
    id: number;
    type: string;
    start_date: string;
    end_date: string;
    days: number;
    unpaid_days: number;
    has_document: boolean;
    reason: string | null;
    status: string;
    review_note: string | null;
};

export default function Leaves({
    year,
    balances,
    history,
}: {
    year: number;
    balances: Balance[];
    history: Leave[];
}) {
    const limited = balances.filter((b) => b.total !== null);
    const totals = {
        total: limited.reduce((t, b) => t + (b.total ?? 0), 0),
        used: balances.reduce((t, b) => t + b.used, 0),
        left: limited.reduce((t, b) => t + (b.left ?? 0), 0),
    };

    return (
        <>
            <Head title="Leave" />
            <Page>
                <PageTitle
                    title={`Leave ${year}`}
                    description="Your allowance, what you have taken and what is left."
                    action={
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    router.get('/leaves', { year: year - 1 })
                                }
                            >
                                ‹ {year - 1}
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    router.get('/leaves', { year: year + 1 })
                                }
                            >
                                {year + 1} ›
                            </Button>
                            <ApplyLeaveDialog
                                leaveTypes={balances}
                                label="Apply leave"
                            />
                        </div>
                    }
                />

                <div className="grid grid-cols-3 gap-3">
                    <Card>
                        <CardContent className="text-center">
                            <div className="text-2xl font-semibold">
                                {totals.total}
                            </div>
                            <div className="text-xs text-muted-foreground">
                                Total leave (fixed types)
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="text-center">
                            <div className="text-2xl font-semibold">
                                {totals.used}
                            </div>
                            <div className="text-xs text-muted-foreground">
                                Taken
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="text-center">
                            <div className="text-2xl font-semibold text-green-600 dark:text-green-400">
                                {totals.left}
                            </div>
                            <div className="text-xs text-muted-foreground">
                                Left
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <Table
                    head={['Leave type', 'Total', 'Taken', 'Pending', 'Left']}
                >
                    {balances.map((b) => (
                        <tr key={b.id}>
                            <td className="px-3 py-2">
                                <div className="font-medium">{b.name}</div>
                                <div className="text-xs text-muted-foreground">
                                    {b.rules.join(' · ')}
                                </div>
                                {b.prorated && b.prorate_note && (
                                    <div className="mt-0.5 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                                        {b.prorate_note}
                                    </div>
                                )}
                            </td>
                            <td className="px-3 py-2">{b.total ?? '∞'}</td>
                            <td className="px-3 py-2">{b.used}</td>
                            <td className="px-3 py-2">{b.pending}</td>
                            <td className="px-3 py-2 font-medium">
                                {b.left ?? '∞'}
                            </td>
                        </tr>
                    ))}
                </Table>

                <h2 className="mt-2 font-semibold">Leave history</h2>
                {history.length === 0 ? (
                    <Empty>No leave taken in {year}.</Empty>
                ) : (
                    <Table
                        head={[
                            'Type',
                            'From',
                            'To',
                            'Days',
                            'Status',
                            'Reason',
                            '',
                        ]}
                    >
                        {history.map((l) => (
                            <tr key={l.id}>
                                <td className="px-3 py-2">{l.type}</td>
                                <td className="px-3 py-2">
                                    {fmtDate(l.start_date)}
                                </td>
                                <td className="px-3 py-2">
                                    {fmtDate(l.end_date)}
                                </td>
                                <td className="px-3 py-2">
                                    {l.days}
                                    {l.unpaid_days > 0 && (
                                        <span className="ml-1 text-xs text-amber-600">
                                            ({l.unpaid_days} unpaid)
                                        </span>
                                    )}
                                </td>
                                <td className="px-3 py-2">
                                    <StatusBadge status={l.status} />
                                </td>
                                <td className="px-3 py-2 text-muted-foreground">
                                    {l.review_note ?? l.reason}
                                </td>
                                <td className="px-3 py-2 text-right">
                                    {l.status === 'pending' && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() =>
                                                confirm(
                                                    'Cancel this request?',
                                                ) &&
                                                router.delete(
                                                    `/leaves/${l.id}`,
                                                    { preserveScroll: true },
                                                )
                                            }
                                        >
                                            Cancel
                                        </Button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </Table>
                )}
            </Page>
        </>
    );
}

Leaves.layout = { breadcrumbs: [{ title: 'Leave', href: '/leaves' }] };
