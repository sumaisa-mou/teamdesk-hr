import { Head, router } from '@inertiajs/react';
import { Card, CardContent } from '@/components/ui/card';
import { AttendanceBar } from '@/components/hr/attendance-bar';
import {
    Empty,
    MonthNav,
    Page,
    PageTitle,
    StatusBadge,
    fmtDate,
} from '@/components/hr/ui';

type Entry = {
    id: number;
    check_in: string | null;
    check_out: string | null;
    source: string;
    note: string | null;
};
type Day = {
    date: string;
    check_in: string | null;
    check_out: string | null;
    is_late: boolean;
    late_minutes: number;
    is_early_out: boolean;
    early_minutes: number;
    worked_minutes: number | null;
    entries: Entry[];
};

type Props = {
    employee: { id: number; name: string };
    month: string;
    days: Day[];
    stats: { present: number; late: number; early_out: number };
};

const hours = (m: number | null) =>
    m === null ? '—' : `${Math.floor(m / 60)}h ${m % 60}m`;

export default function Attendance({ employee, month, days, stats }: Props) {
    return (
        <>
            <Head title="Attendance" />
            <Page>
                <PageTitle
                    title="Attendance"
                    description={`${employee.name} · manual and device entries`}
                    action={
                        <MonthNav
                            month={month}
                            onChange={(m) =>
                                router.get(
                                    '/attendance',
                                    { month: m, user: employee.id },
                                    { preserveScroll: true },
                                )
                            }
                        />
                    }
                />

                <div className="grid grid-cols-3 gap-3">
                    {[
                        ['Days present', stats.present, ''],
                        [
                            'Late entries',
                            stats.late,
                            'text-red-600 dark:text-red-400',
                        ],
                        [
                            'Early outs',
                            stats.early_out,
                            'text-red-600 dark:text-red-400',
                        ],
                    ].map(([label, value, cls]) => (
                        <Card key={label as string}>
                            <CardContent className="text-center">
                                <div
                                    className={`text-2xl font-semibold ${cls}`}
                                >
                                    {value}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                    {label}
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {days.length === 0 ? (
                    <Empty>No attendance recorded this month.</Empty>
                ) : (
                    <div className="space-y-3">
                        {days.map((d) => (
                            <Card key={d.date}>
                                <CardContent className="space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="font-medium">
                                            {fmtDate(d.date)}
                                        </div>
                                        <div className="text-sm text-muted-foreground">
                                            {d.check_in ?? '--:--'} →{' '}
                                            {d.check_out ?? '--:--'} ·{' '}
                                            {hours(d.worked_minutes)}
                                        </div>
                                    </div>
                                    <AttendanceBar
                                        checkIn={d.check_in}
                                        checkOut={d.check_out}
                                        isLate={d.is_late}
                                        lateMinutes={d.late_minutes}
                                        isEarlyOut={d.is_early_out}
                                        earlyMinutes={d.early_minutes}
                                    />
                                    <ul className="space-y-1 text-sm">
                                        {d.entries.map((e) => (
                                            <li
                                                key={e.id}
                                                className="flex flex-wrap items-center gap-2 text-muted-foreground"
                                            >
                                                <StatusBadge
                                                    status={e.source}
                                                />
                                                <span className="tabular-nums">
                                                    {e.check_in ?? '--:--'} →{' '}
                                                    {e.check_out ?? '--:--'}
                                                </span>
                                                {e.note && (
                                                    <span>· {e.note}</span>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </Page>
        </>
    );
}

Attendance.layout = {
    breadcrumbs: [{ title: 'Attendance', href: '/attendance' }],
};
