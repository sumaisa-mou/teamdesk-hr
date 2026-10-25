import { Head, Link, router, usePage } from '@inertiajs/react';
import { Megaphone, PartyPopper, Sparkles } from 'lucide-react';
import { ApplyLeaveDialog } from '@/components/hr/apply-leave-dialog';
import type { LeaveTypeOption } from '@/components/hr/apply-leave-dialog';
import { CheckInCard } from '@/components/hr/check-in-card';
import type { TodayData } from '@/components/hr/check-in-card';
import { LeaveCalendar } from '@/components/hr/leave-calendar';
import type { CalendarData } from '@/components/hr/leave-calendar';
import { Empty, Page, fmtDate } from '@/components/hr/ui';

type Props = {
    announcements: {
        id: number;
        title: string;
        body: string;
        created_at: string;
    }[];
    calendar: CalendarData;
    leaveTypes: LeaveTypeOption[];
    outToday: {
        id: number;
        name: string;
        designation: string | null;
        type: string;
        until: string;
    }[];
    today: TodayData;
    monthStats: { present: number; late: number; early_out: number };
    pendingApprovals: number | null;
};

const AVATARS = [
    'bg-indigo-500',
    'bg-violet-500',
    'bg-fuchsia-500',
    'bg-sky-500',
    'bg-emerald-500',
    'bg-amber-500',
    'bg-rose-500',
];
const initials = (name: string) =>
    name
        .split(' ')
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

function greeting() {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Dashboard({
    announcements,
    calendar,
    leaveTypes,
    outToday,
    today,
    monthStats,
    pendingApprovals,
}: Props) {
    const { auth } = usePage<{ auth: { user: { name: string } } }>().props;

    return (
        <>
            <Head title="Dashboard" />
            <Page>
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 p-6 text-white shadow-md">
                    <div className="absolute -top-10 -right-10 size-48 rounded-full bg-white/10" />
                    <div className="absolute right-24 -bottom-16 size-40 rounded-full bg-white/10" />
                    <div className="relative flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h1 className="text-2xl font-semibold">
                                {greeting()}, {auth.user.name.split(' ')[0]} 👋
                            </h1>
                            <p className="text-sm text-indigo-100">
                                Here's what's happening at work today.
                            </p>
                        </div>
                        <div className="flex gap-3 text-center">
                            {[
                                ['Present', monthStats.present],
                                ['Late', monthStats.late],
                                ['Early out', monthStats.early_out],
                            ].map(([label, value]) => (
                                <div
                                    key={label as string}
                                    className="min-w-20 rounded-xl bg-white/15 px-3 py-2 backdrop-blur"
                                >
                                    <div className="text-xl font-semibold">
                                        {value}
                                    </div>
                                    <div className="text-[11px] tracking-wide text-indigo-100 uppercase">
                                        {label} · this month
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {pendingApprovals ? (
                    <Link
                        href="/admin/leave-requests"
                        className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
                    >
                        ⏳ {pendingApprovals} leave request
                        {pendingApprovals > 1 ? 's' : ''} waiting for your
                        approval →
                    </Link>
                ) : null}

                <div className="grid gap-4 lg:grid-cols-3">
                    <div className="space-y-4 lg:col-span-2">
                        <section className="rounded-xl border bg-card p-5 shadow-sm">
                            <h2 className="mb-3 flex items-center gap-2 font-semibold">
                                <span className="flex size-7 items-center justify-center rounded-lg bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-950">
                                    <Megaphone className="size-4" />
                                </span>
                                Announcements
                            </h2>
                            {announcements.length === 0 ? (
                                <Empty>No announcements yet.</Empty>
                            ) : (
                                <ul className="space-y-3">
                                    {announcements.map((a, i) => (
                                        <li
                                            key={a.id}
                                            className={`rounded-lg border-l-4 bg-muted/60 px-4 py-3 ${i === 0 ? 'border-fuchsia-500' : 'border-violet-400'}`}
                                        >
                                            <div className="flex items-baseline justify-between gap-2">
                                                <h3 className="font-medium">
                                                    {a.title}
                                                </h3>
                                                <span className="shrink-0 text-xs text-muted-foreground">
                                                    {fmtDate(a.created_at)}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">
                                                {a.body}
                                            </p>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>

                        <section className="rounded-xl border bg-card p-5 shadow-sm">
                            <div className="mb-3 flex items-center justify-between gap-2">
                                <h2 className="flex items-center gap-2 font-semibold">
                                    <span className="flex size-7 items-center justify-center rounded-lg bg-violet-100 text-violet-600 dark:bg-violet-950">
                                        <PartyPopper className="size-4" />
                                    </span>
                                    Calendar
                                </h2>
                                <ApplyLeaveDialog leaveTypes={leaveTypes} />
                            </div>
                            <LeaveCalendar
                                data={calendar}
                                onMonthChange={(month) =>
                                    router.get(
                                        '/dashboard',
                                        { month },
                                        {
                                            only: ['calendar'],
                                            preserveState: true,
                                            preserveScroll: true,
                                            replace: true,
                                        },
                                    )
                                }
                            />
                        </section>
                    </div>

                    <div className="space-y-4">
                        <section className="rounded-xl border bg-card p-5 shadow-sm">
                            <h2 className="mb-3 flex items-center gap-2 font-semibold">
                                <span className="flex size-7 items-center justify-center rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-950">
                                    <Sparkles className="size-4" />
                                </span>
                                Who's out today
                                <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                                    {outToday.length}
                                </span>
                            </h2>
                            {outToday.length === 0 ? (
                                <Empty>Everyone is in today 🎉</Empty>
                            ) : (
                                <ul className="space-y-3">
                                    {outToday.map((p) => (
                                        <li
                                            key={p.id}
                                            className="flex items-center gap-3 text-sm"
                                        >
                                            <span
                                                className={`flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${AVATARS[p.id % AVATARS.length]}`}
                                            >
                                                {initials(p.name)}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="truncate font-medium">
                                                    {p.name}
                                                </div>
                                                <div className="truncate text-xs text-muted-foreground">
                                                    {p.designation ?? '—'}
                                                </div>
                                            </div>
                                            <div className="text-right text-xs">
                                                <span className="rounded-full bg-blue-100 px-2 py-0.5 font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                                                    {p.type}
                                                </span>
                                                <div className="mt-1 text-muted-foreground">
                                                    till {fmtDate(p.until)}
                                                </div>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>

                        <CheckInCard today={today} />
                    </div>
                </div>
            </Page>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [{ title: 'Dashboard', href: '/dashboard' }],
};
