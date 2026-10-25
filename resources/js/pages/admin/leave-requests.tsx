import { Head, router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import {
    Empty,
    Page,
    PageTitle,
    StatusBadge,
    Table,
    fmtDate,
} from '@/components/hr/ui';

type Leave = {
    id: number;
    employee: string;
    type: string;
    start_date: string;
    end_date: string;
    days: number;
    reason: string | null;
    status: string;
    review_note: string | null;
    unpaid_days: number;
    exceeds_cap: boolean;
    lead_cleared: boolean;
    has_document: boolean;
};

function Flags({ l }: { l: Leave }) {
    return (
        <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
            {l.exceeds_cap && (
                <span className="rounded bg-red-100 px-1.5 py-0.5 font-medium text-red-800 dark:bg-red-950 dark:text-red-200">
                    Exceeds cap · exception
                </span>
            )}
            {l.unpaid_days > 0 && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                    {l.unpaid_days} day(s) unpaid
                </span>
            )}
            {l.lead_cleared && (
                <span className="rounded bg-green-100 px-1.5 py-0.5 text-green-800 dark:bg-green-950 dark:text-green-200">
                    Team Lead cleared
                </span>
            )}
            {l.has_document && (
                <a
                    href={`/leaves/${l.id}/document`}
                    className="rounded bg-indigo-100 px-1.5 py-0.5 text-indigo-800 underline dark:bg-indigo-950 dark:text-indigo-200"
                >
                    Medical document
                </a>
            )}
        </div>
    );
}

export default function LeaveRequests({
    pending,
    recent,
}: {
    pending: Leave[];
    recent: Leave[];
}) {
    const review = (id: number, status: 'approved' | 'rejected') => {
        const review_note =
            status === 'rejected'
                ? (prompt('Reason for rejection (optional)') ?? '')
                : '';
        router.patch(
            `/admin/leave-requests/${id}`,
            { status, review_note },
            { preserveScroll: true },
        );
    };

    return (
        <>
            <Head title="Leave requests" />
            <Page>
                <PageTitle title="Leave requests" />
                <h2 className="font-semibold">Pending ({pending.length})</h2>
                {pending.length === 0 ? (
                    <Empty>Nothing waiting for approval.</Empty>
                ) : (
                    <Table
                        head={[
                            'Employee',
                            'Type',
                            'From',
                            'To',
                            'Days',
                            'Reason',
                            '',
                        ]}
                    >
                        {pending.map((l) => (
                            <tr key={l.id}>
                                <td className="px-3 py-2 font-medium">
                                    {l.employee}
                                </td>
                                <td className="px-3 py-2">{l.type}</td>
                                <td className="px-3 py-2">
                                    {fmtDate(l.start_date)}
                                </td>
                                <td className="px-3 py-2">
                                    {fmtDate(l.end_date)}
                                </td>
                                <td className="px-3 py-2">{l.days}</td>
                                <td className="px-3 py-2 text-muted-foreground">
                                    {l.reason}
                                    <Flags l={l} />
                                </td>
                                <td className="px-3 py-2">
                                    <div className="flex justify-end gap-2">
                                        <Button
                                            size="sm"
                                            onClick={() =>
                                                review(l.id, 'approved')
                                            }
                                        >
                                            Approve
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                review(l.id, 'rejected')
                                            }
                                        >
                                            Reject
                                        </Button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </Table>
                )}
                <h2 className="mt-2 font-semibold">Recently reviewed</h2>
                {recent.length === 0 ? (
                    <Empty>No reviewed requests yet.</Empty>
                ) : (
                    <Table
                        head={[
                            'Employee',
                            'Type',
                            'From',
                            'To',
                            'Days',
                            'Status',
                            'Note',
                        ]}
                    >
                        {recent.map((l) => (
                            <tr key={l.id}>
                                <td className="px-3 py-2 font-medium">
                                    {l.employee}
                                </td>
                                <td className="px-3 py-2">{l.type}</td>
                                <td className="px-3 py-2">
                                    {fmtDate(l.start_date)}
                                </td>
                                <td className="px-3 py-2">
                                    {fmtDate(l.end_date)}
                                </td>
                                <td className="px-3 py-2">{l.days}</td>
                                <td className="px-3 py-2">
                                    <StatusBadge status={l.status} />
                                </td>
                                <td className="px-3 py-2 text-muted-foreground">
                                    {l.review_note}
                                    <Flags l={l} />
                                </td>
                            </tr>
                        ))}
                    </Table>
                )}
            </Page>
        </>
    );
}

LeaveRequests.layout = {
    breadcrumbs: [{ title: 'Leave requests', href: '/admin/leave-requests' }],
};
