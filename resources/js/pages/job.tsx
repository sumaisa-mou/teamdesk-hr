import { Head } from '@inertiajs/react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SalaryBreakdown } from '@/components/hr/salary-breakdown';
import type { SalaryCurrent } from '@/components/hr/salary-breakdown';
import {
    Empty,
    Page,
    PageTitle,
    StatusBadge,
    Table,
    fmtDate,
    money,
} from '@/components/hr/ui';

type Props = {
    job: {
        designation: string | null;
        department: string | null;
        joining_date: string | null;
        shift_start: string;
        shift_end: string;
    };
    salary: SalaryCurrent | null;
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
    perks: {
        id: number;
        name: string;
        description: string | null;
        kind: string;
        color: string;
    }[];
    assets: {
        id: number;
        category: string;
        name: string;
        identifier: string | null;
        assigned_on: string | null;
        note: string | null;
    }[];
};

export default function Job({
    job,
    salary,
    increments,
    promotions,
    perks,
    assets,
}: Props) {
    const devices = assets.filter((a) => a.category === 'device');
    const facilities = assets.filter((a) => a.category === 'facility');

    return (
        <>
            <Head title="Job" />
            <Page>
                <PageTitle title="Job" />
                <Card>
                    <CardContent className="grid gap-4 text-sm sm:grid-cols-4">
                        <div>
                            <div className="text-xs text-muted-foreground">
                                Designation
                            </div>
                            {job.designation ?? '—'}
                        </div>
                        <div>
                            <div className="text-xs text-muted-foreground">
                                Department
                            </div>
                            {job.department ?? '—'}
                        </div>
                        <div>
                            <div className="text-xs text-muted-foreground">
                                Joining date
                            </div>
                            {fmtDate(job.joining_date)}
                        </div>
                        <div>
                            <div className="text-xs text-muted-foreground">
                                Shift
                            </div>
                            {job.shift_start.slice(0, 5)} –{' '}
                            {job.shift_end.slice(0, 5)}
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Salary breakdown</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <SalaryBreakdown current={salary} />
                    </CardContent>
                </Card>

                {perks.length > 0 && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Office facilities</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ul className="flex flex-wrap gap-3">
                                {perks.map((p) => (
                                    <li
                                        key={p.id}
                                        className="rounded-xl border bg-muted/40 px-4 py-2 text-sm"
                                    >
                                        <div className="font-medium">
                                            {p.name}
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            {p.kind === 'daily'
                                                ? 'Every working day'
                                                : 'Monthly'}
                                            {p.description
                                                ? ` · ${p.description}`
                                                : ''}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                    </Card>
                )}

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Increments</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {increments.length === 0 ? (
                                <Empty>No increments yet.</Empty>
                            ) : (
                                <Table
                                    head={['Date', 'Previous', 'New', 'Note']}
                                >
                                    {increments.map((i) => (
                                        <tr key={i.id}>
                                            <td className="px-3 py-2">
                                                {fmtDate(i.effective_date)}
                                            </td>
                                            <td className="px-3 py-2 tabular-nums">
                                                {money(i.previous_salary)}
                                            </td>
                                            <td className="px-3 py-2 font-medium tabular-nums">
                                                {money(i.new_salary)}
                                            </td>
                                            <td className="px-3 py-2 text-muted-foreground">
                                                {i.note}
                                            </td>
                                        </tr>
                                    ))}
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>Promotions</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {promotions.length === 0 ? (
                                <Empty>No promotions yet.</Empty>
                            ) : (
                                <Table head={['Date', 'From', 'To', 'Note']}>
                                    {promotions.map((p) => (
                                        <tr key={p.id}>
                                            <td className="px-3 py-2">
                                                {fmtDate(p.effective_date)}
                                            </td>
                                            <td className="px-3 py-2">
                                                {p.from_designation ?? '—'}
                                            </td>
                                            <td className="px-3 py-2 font-medium">
                                                {p.to_designation}
                                            </td>
                                            <td className="px-3 py-2 text-muted-foreground">
                                                {p.note}
                                            </td>
                                        </tr>
                                    ))}
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                    {[
                        ['Devices from office', devices],
                        ['Facilities from office', facilities],
                    ].map(([title, list]) => (
                        <Card key={title as string}>
                            <CardHeader>
                                <CardTitle>{title as string}</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {(list as typeof assets).length === 0 ? (
                                    <Empty>Nothing assigned.</Empty>
                                ) : (
                                    <ul className="space-y-2 text-sm">
                                        {(list as typeof assets).map((a) => (
                                            <li
                                                key={a.id}
                                                className="flex items-center justify-between gap-2"
                                            >
                                                <div>
                                                    <div className="font-medium">
                                                        {a.name}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {[
                                                            a.identifier,
                                                            a.assigned_on &&
                                                                `since ${fmtDate(a.assigned_on)}`,
                                                            a.note,
                                                        ]
                                                            .filter(Boolean)
                                                            .join(' · ')}
                                                    </div>
                                                </div>
                                                <StatusBadge
                                                    status={a.category}
                                                />
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </Page>
        </>
    );
}

Job.layout = { breadcrumbs: [{ title: 'Job', href: '/job' }] };
