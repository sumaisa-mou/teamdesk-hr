import { Head, Link, router } from '@inertiajs/react';
import {
    Bell,
    Cake,
    CalendarDays,
    Check,
    ChevronRight,
    PartyPopper,
    Plus,
    Trash2,
    Utensils,
} from 'lucide-react';
import { useState } from 'react';
import {
    MonthNav,
    Page,
    StatusBadge,
    fmtDate,
    money,
} from '@/components/hr/ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

type Leave = {
    id: number;
    user_id: number;
    name: string;
    type: string;
    status: string;
};
type Lunch = {
    id: number;
    name: string;
    color: string;
    units: number;
    enrolled: number;
    on_leave: number;
    off_reason: string | null;
    cost: number | null;
};
type Reminder = {
    id: number;
    title: string;
    kind: 'general' | 'payslip';
    recurring: boolean;
    done: boolean;
    toggleable: boolean;
    link: string | null;
    payslip_month: string | null;
};
type Event = { type: 'birthday' | 'anniversary'; name: string; years?: number };
type Day = {
    date: string;
    weekend: boolean;
    holiday: { id: number; name: string } | null;
    leaves: Leave[];
    lunch: Lunch[];
    reminders: Reminder[];
    events: Event[];
};
type Pulse = {
    today: string;
    off_day: boolean;
    employees: number;
    present: number;
    late: { id: number; name: string; minutes: number; check_in: string }[];
    on_leave: string[];
    absent: number;
    pending_leave: number;
    lunch: { name: string; color: string; units: number }[];
    payslips: { month: string; eligible: number; published: number };
    next_holiday: { date: string; name: string } | null;
    attention: {
        pending_leave: {
            id: number;
            name: string;
            type: string;
            start: string;
            end: string;
            days: number;
        }[];
        no_salary: { id: number; name: string }[];
        overdue_reminders: number;
    };
};
type Upcoming = {
    date: string;
    type: 'holiday' | 'reminder' | 'birthday' | 'anniversary';
    label: string;
    done?: boolean;
    link?: string | null;
}[];

const LUNCH_BG: Record<string, string> = {
    indigo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200',
    emerald:
        'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
    rose: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
    sky: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200',
    violet: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
};
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LAYERS = [
    ['leave', 'Leave'],
    ['lunch', 'Lunch'],
    ['holiday', 'Holidays'],
    ['reminder', 'Reminders'],
    ['people', 'Birthdays'],
] as const;
type Layer = (typeof LAYERS)[number][0];

const first = (name: string) => name.split(' ')[0];
const patch = (url: string, data: Record<string, string> = {}) =>
    router.patch(url, data, { preserveScroll: true });
const post = (url: string, data: Record<string, string>) =>
    router.post(url, data, { preserveScroll: true });
const del = (url: string) => router.delete(url, { preserveScroll: true });

/* ---------- day popup ---------- */

function Section({
    title,
    icon,
    children,
}: {
    title: string;
    icon: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
                {icon}
                {title}
            </h3>
            {children}
        </section>
    );
}

function DayDialog({ day, onClose }: { day: Day; onClose: () => void }) {
    const [holidayName, setHolidayName] = useState('');
    const [title, setTitle] = useState('');
    const [kind, setKind] = useState<'general' | 'payslip'>('general');
    const [monthly, setMonthly] = useState(false);
    const d = new Date(day.date + 'T00:00:00');

    const review = (id: number, status: 'approved' | 'rejected') =>
        patch(`/admin/leave-requests/${id}`, {
            status,
            review_note:
                status === 'rejected'
                    ? (prompt('Reason for rejection (optional)') ?? '')
                    : '',
        });

    return (
        <Dialog open onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>
                        {d.toLocaleDateString(undefined, {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                        })}
                    </DialogTitle>
                    <DialogDescription className="flex flex-wrap gap-2">
                        {day.holiday && (
                            <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-800 dark:bg-purple-950 dark:text-purple-200">
                                {day.holiday.name}
                            </span>
                        )}
                        {day.weekend && (
                            <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
                                Weekly off
                            </span>
                        )}
                        {!day.holiday && !day.weekend && (
                            <span className="text-xs">Working day</span>
                        )}
                    </DialogDescription>
                </DialogHeader>

                <Section
                    title={`On leave (${day.leaves.length})`}
                    icon={<CalendarDays className="size-4 text-blue-500" />}
                >
                    {day.leaves.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Nobody is on leave.
                        </p>
                    ) : (
                        <ul className="divide-y rounded-lg border">
                            {day.leaves.map((l) => (
                                <li
                                    key={l.id}
                                    className="flex items-center gap-2 px-3 py-2 text-sm"
                                >
                                    <span className="min-w-0 flex-1">
                                        <span className="font-medium">
                                            {l.name}
                                        </span>
                                        <span className="ml-2 text-xs text-muted-foreground">
                                            {l.type}
                                        </span>
                                    </span>
                                    <StatusBadge status={l.status} />
                                    {l.status === 'pending' && (
                                        <>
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
                                        </>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>

                <Section
                    title="Lunch & facilities"
                    icon={<Utensils className="size-4 text-amber-500" />}
                >
                    {day.lunch.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            No daily facilities set up.
                        </p>
                    ) : (
                        <div className="grid gap-2 sm:grid-cols-2">
                            {day.lunch.map((l) => (
                                <Link
                                    key={l.id}
                                    href={`/admin/facilities?facility=${l.id}&date=${day.date}`}
                                    className={cn(
                                        'rounded-xl p-3 transition hover:shadow-md',
                                        LUNCH_BG[l.color] ?? LUNCH_BG.indigo,
                                    )}
                                >
                                    <div className="text-xs font-medium tracking-wide uppercase opacity-80">
                                        {l.name}
                                    </div>
                                    <div className="text-3xl font-semibold tabular-nums">
                                        {l.units}
                                    </div>
                                    <div className="text-xs opacity-80">
                                        {l.off_reason ??
                                            `${l.enrolled} enrolled · ${l.on_leave} on leave`}
                                        {l.cost !== null &&
                                            !l.off_reason &&
                                            ` · ${money(l.cost)}`}
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </Section>

                <Section
                    title="Holiday"
                    icon={<PartyPopper className="size-4 text-purple-500" />}
                >
                    {day.holiday ? (
                        <div className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                            <span className="font-medium">
                                {day.holiday.name}
                            </span>
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                    confirm('Remove this holiday?') &&
                                    del(`/admin/holidays/${day.holiday!.id}`)
                                }
                            >
                                <Trash2 /> Remove
                            </Button>
                        </div>
                    ) : (
                        <form
                            className="flex gap-2"
                            onSubmit={(e) => {
                                e.preventDefault();
                                post('/admin/holidays', {
                                    date: day.date,
                                    name: holidayName,
                                });
                                setHolidayName('');
                            }}
                        >
                            <input
                                required
                                value={holidayName}
                                onChange={(e) => setHolidayName(e.target.value)}
                                placeholder="Holiday name, e.g. Eid day"
                                className="h-9 flex-1 rounded-md border bg-transparent px-3 text-sm"
                            />
                            <Button type="submit" size="sm">
                                Mark holiday
                            </Button>
                        </form>
                    )}
                </Section>

                <Section
                    title={`Reminders (${day.reminders.length})`}
                    icon={<Bell className="size-4 text-emerald-500" />}
                >
                    {day.reminders.length > 0 && (
                        <ul className="divide-y rounded-lg border">
                            {day.reminders.map((r) => (
                                <li
                                    key={r.id}
                                    className="flex items-center gap-2 px-3 py-2 text-sm"
                                >
                                    {r.toggleable ? (
                                        <input
                                            type="checkbox"
                                            checked={r.done}
                                            onChange={() =>
                                                patch(
                                                    `/admin/reminders/${r.id}/toggle`,
                                                )
                                            }
                                            className="size-4 accent-emerald-600"
                                            aria-label="Done"
                                        />
                                    ) : (
                                        <span
                                            className={cn(
                                                'flex size-4 items-center justify-center rounded-full',
                                                r.done
                                                    ? 'bg-emerald-500 text-white'
                                                    : 'border border-dashed border-amber-500',
                                            )}
                                        >
                                            {r.done && (
                                                <Check className="size-3" />
                                            )}
                                        </span>
                                    )}
                                    <span
                                        className={cn(
                                            'min-w-0 flex-1',
                                            r.done &&
                                                'text-muted-foreground line-through',
                                        )}
                                    >
                                        {r.title}
                                        <span className="ml-2 text-xs text-muted-foreground">
                                            {r.kind === 'payslip' &&
                                                `payslips for ${r.payslip_month}${r.done ? ' · all published' : ''}`}
                                            {r.recurring && ' · every month'}
                                        </span>
                                    </span>
                                    {r.link && !r.done && (
                                        <Button
                                            asChild
                                            size="sm"
                                            variant="outline"
                                        >
                                            <Link href={r.link}>Open</Link>
                                        </Button>
                                    )}
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        aria-label="Delete reminder"
                                        onClick={() =>
                                            confirm(
                                                r.recurring
                                                    ? 'Delete this repeating reminder for every month?'
                                                    : 'Delete this reminder?',
                                            ) && del(`/admin/reminders/${r.id}`)
                                        }
                                    >
                                        <Trash2 />
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    )}
                    <form
                        className="grid gap-2 rounded-lg bg-muted/50 p-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            post('/admin/reminders', {
                                date: day.date,
                                title,
                                kind,
                                recurrence: monthly ? 'monthly' : 'none',
                            });
                            setTitle('');
                        }}
                    >
                        <div className="flex gap-2">
                            <input
                                required
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder={
                                    kind === 'payslip'
                                        ? 'e.g. Publish payslips'
                                        : 'Add a reminder…'
                                }
                                className="h-9 flex-1 rounded-md border bg-background px-3 text-sm"
                            />
                            <select
                                value={kind}
                                onChange={(e) => {
                                    const k = e.target.value as
                                        | 'general'
                                        | 'payslip';
                                    setKind(k);
                                    if (k === 'payslip') setMonthly(true);
                                }}
                                className="h-9 rounded-md border bg-background px-2 text-sm"
                            >
                                <option value="general">General</option>
                                <option value="payslip">Payslip due</option>
                            </select>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                            <label className="flex items-center gap-2 text-xs text-muted-foreground">
                                <input
                                    type="checkbox"
                                    checked={monthly}
                                    onChange={(e) =>
                                        setMonthly(e.target.checked)
                                    }
                                    className="size-4 accent-indigo-600"
                                />
                                Repeat on this date every month
                            </label>
                            <Button type="submit" size="sm">
                                <Plus /> Add
                            </Button>
                        </div>
                        {kind === 'payslip' && (
                            <p className="text-xs text-muted-foreground">
                                Payslip reminders tick themselves off once every
                                employee's payslip for the previous month is
                                published.
                            </p>
                        )}
                    </form>
                </Section>

                {day.events.length > 0 && (
                    <Section
                        title="People"
                        icon={<Cake className="size-4 text-pink-500" />}
                    >
                        <ul className="space-y-1 text-sm">
                            {day.events.map((e, i) => (
                                <li key={i}>
                                    {e.type === 'birthday' ? '🎂' : '🎉'}{' '}
                                    <span className="font-medium">
                                        {e.name}
                                    </span>{' '}
                                    <span className="text-muted-foreground">
                                        {e.type === 'birthday'
                                            ? 'birthday'
                                            : `${e.years} year${e.years === 1 ? '' : 's'} at the company`}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </Section>
                )}
            </DialogContent>
        </Dialog>
    );
}

/* ---------- calendar ---------- */

function Cell({
    day,
    layers,
    today,
    onOpen,
}: {
    day: Day;
    layers: Set<Layer>;
    today: boolean;
    onOpen: () => void;
}) {
    const shown = day.leaves.slice(0, 2);
    const more = day.leaves.length - shown.length;
    const lunch = day.lunch.filter((l) => !l.off_reason || l.units > 0);

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={onOpen}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpen()}
            className={cn(
                'flex min-h-24 cursor-pointer flex-col gap-1 rounded-lg border p-1.5 text-left transition hover:border-primary hover:shadow-sm md:min-h-32',
                day.weekend && 'bg-muted/50',
                layers.has('holiday') &&
                    day.holiday &&
                    'border-purple-300 bg-purple-50 dark:border-purple-900 dark:bg-purple-950/40',
                today && 'ring-2 ring-primary',
            )}
        >
            <div className="flex items-start justify-between gap-1">
                <span
                    className={cn(
                        'text-sm font-semibold',
                        today &&
                            'flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground',
                    )}
                >
                    {Number(day.date.slice(8))}
                </span>
                <span className="flex items-center gap-1">
                    {layers.has('people') && day.events.length > 0 && (
                        <span
                            title={day.events.map((e) => e.name).join(', ')}
                            className="text-xs"
                        >
                            {day.events.some((e) => e.type === 'birthday')
                                ? '🎂'
                                : '🎉'}
                        </span>
                    )}
                    {layers.has('lunch') &&
                        lunch.map((l) => (
                            <span
                                key={l.id}
                                title={`${l.name}: ${l.units}`}
                                className={cn(
                                    'flex items-center gap-0.5 rounded-full px-1.5 text-[10px] font-semibold tabular-nums',
                                    LUNCH_BG[l.color] ?? LUNCH_BG.indigo,
                                )}
                            >
                                <Utensils className="size-2.5" />
                                {l.units}
                            </span>
                        ))}
                </span>
            </div>

            {layers.has('holiday') && day.holiday && (
                <div className="truncate rounded bg-purple-200/80 px-1 text-[10px] font-medium text-purple-900 dark:bg-purple-900 dark:text-purple-100">
                    {day.holiday.name}
                </div>
            )}

            {layers.has('leave') && (
                <div className="space-y-0.5">
                    {shown.map((l) => (
                        <div
                            key={l.id}
                            title={`${l.name} · ${l.type} (${l.status})`}
                            className={cn(
                                'truncate rounded px-1 text-[10px] font-medium',
                                l.status === 'approved'
                                    ? 'bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100'
                                    : 'border border-dashed border-amber-400 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100',
                            )}
                        >
                            {first(l.name)}
                        </div>
                    ))}
                    {more > 0 && (
                        <div className="px-1 text-[10px] font-semibold text-primary">
                            +{more} more
                        </div>
                    )}
                </div>
            )}

            {layers.has('reminder') &&
                day.reminders.map((r) => (
                    <div
                        key={r.id}
                        title={r.title}
                        className={cn(
                            'flex items-center gap-1 truncate rounded px-1 text-[10px] font-medium',
                            r.done
                                ? 'bg-emerald-100 text-emerald-800 line-through dark:bg-emerald-950 dark:text-emerald-200'
                                : r.kind === 'payslip'
                                  ? 'bg-amber-200 text-amber-950'
                                  : 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
                        )}
                    >
                        <Bell className="size-2.5 shrink-0" />
                        <span className="truncate">{r.title}</span>
                    </div>
                ))}
        </div>
    );
}

/* ---------- right column ---------- */

function Card({
    title,
    children,
    className,
}: {
    title: string;
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <section
            className={cn(
                'rounded-2xl border bg-card p-5 shadow-sm',
                className,
            )}
        >
            <h2 className="mb-3 font-semibold">{title}</h2>
            {children}
        </section>
    );
}

function Kpi({
    label,
    value,
    hint,
    tone,
    href,
}: {
    label: string;
    value: React.ReactNode;
    hint?: string;
    tone: string;
    href?: string;
}) {
    const inner = (
        <div
            className={cn(
                'h-full rounded-2xl border bg-card p-4 shadow-sm transition',
                href && 'hover:-translate-y-0.5 hover:shadow-md',
            )}
        >
            <div className={cn('mb-2 h-1 w-8 rounded-full', tone)} />
            <div className="text-2xl font-semibold tabular-nums">{value}</div>
            <div className="text-xs font-medium text-muted-foreground">
                {label}
            </div>
            {hint && (
                <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {hint}
                </div>
            )}
        </div>
    );
    return href ? <Link href={href}>{inner}</Link> : inner;
}

const UPCOMING_ICON = {
    holiday: '🏖️',
    reminder: '🔔',
    birthday: '🎂',
    anniversary: '🎉',
} as const;

export default function AdminDashboard({
    calendar,
    pulse,
    upcoming,
}: {
    calendar: { month: string; label: string; days: Day[] };
    pulse: Pulse;
    upcoming: Upcoming;
}) {
    const [layers, setLayers] = useState<Set<Layer>>(
        new Set(LAYERS.map(([k]) => k)),
    );
    const [selected, setSelected] = useState<string | null>(null);
    const selectedDay = calendar.days.find((d) => d.date === selected) ?? null;
    const lead = new Date(calendar.days[0].date + 'T00:00:00').getDay();
    const toggle = (k: Layer) =>
        setLayers((s) => {
            const n = new Set(s);
            if (n.has(k)) {
                n.delete(k);
            } else {
                n.add(k);
            }
            return n;
        });
    const goMonth = (month: string) =>
        router.get(
            '/admin/dashboard',
            { month },
            {
                only: ['calendar'],
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );

    const working = pulse.present + pulse.on_leave.length + pulse.absent || 1;
    const pct = (n: number) => `${(n / working) * 100}%`;
    const slip = pulse.payslips;
    const lunchTotal = pulse.lunch.reduce((a, l) => a + l.units, 0);

    return (
        <>
            <Head title="HR Dashboard" />
            <Page>
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-900 to-violet-800 p-6 text-white shadow-md">
                    <div className="absolute -top-12 -right-12 size-52 rounded-full bg-white/5" />
                    <div className="absolute right-32 bottom-[-4rem] size-40 rounded-full bg-white/5" />
                    <div className="relative">
                        <div className="text-xs tracking-widest text-indigo-200 uppercase">
                            HR command centre
                        </div>
                        <h1 className="mt-1 text-2xl font-semibold">
                            {new Date(
                                pulse.today + 'T00:00:00',
                            ).toLocaleDateString(undefined, {
                                weekday: 'long',
                                day: 'numeric',
                                month: 'long',
                            })}
                        </h1>
                        <p className="text-sm text-indigo-100">
                            {pulse.off_day
                                ? 'Office is closed today.'
                                : `${pulse.present} of ${pulse.employees} in${pulse.on_leave.length ? `, ${pulse.on_leave.length} on leave` : ''}${pulse.late.length ? `, ${pulse.late.length} late` : ''}.`}
                            {pulse.pending_leave > 0 &&
                                ` ${pulse.pending_leave} leave request${pulse.pending_leave > 1 ? 's' : ''} need you.`}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
                    <Kpi
                        label="Employees"
                        value={pulse.employees}
                        tone="bg-indigo-500"
                        href="/employees"
                    />
                    <Kpi
                        label="Present today"
                        value={pulse.present}
                        hint={
                            pulse.off_day
                                ? 'Off day'
                                : `${Math.round((pulse.present / Math.max(1, pulse.employees)) * 100)}% of team`
                        }
                        tone="bg-emerald-500"
                        href="/attendance"
                    />
                    <Kpi
                        label="On leave"
                        value={pulse.on_leave.length}
                        hint={pulse.on_leave.slice(0, 2).map(first).join(', ')}
                        tone="bg-blue-500"
                    />
                    <Kpi
                        label="Late today"
                        value={pulse.late.length}
                        hint={
                            pulse.late[0]
                                ? `${first(pulse.late[0].name)} +${pulse.late[0].minutes}m`
                                : undefined
                        }
                        tone="bg-rose-500"
                    />
                    <Kpi
                        label="Not in yet"
                        value={pulse.absent}
                        hint="no check-in, no leave"
                        tone="bg-orange-500"
                    />
                    <Kpi
                        label="Pending leave"
                        value={pulse.pending_leave}
                        tone="bg-amber-500"
                        href="/admin/leave-requests"
                    />
                    <Kpi
                        label="Lunch today"
                        value={lunchTotal}
                        hint={pulse.lunch.map((l) => l.name).join(', ')}
                        tone="bg-yellow-500"
                        href="/admin/facilities"
                    />
                    <Kpi
                        label={`Payslips ${slip.month}`}
                        value={`${slip.published}/${slip.eligible}`}
                        hint={
                            slip.eligible > 0 && slip.published >= slip.eligible
                                ? 'All published ✓'
                                : 'Publish now →'
                        }
                        tone="bg-violet-500"
                        href={`/admin/payslips?month=${slip.month}`}
                    />
                </div>

                <div className="grid gap-4 xl:grid-cols-3">
                    <section className="rounded-2xl border bg-card p-4 shadow-sm xl:col-span-2">
                        <div className="mb-3 flex flex-wrap items-center gap-3">
                            <MonthNav
                                month={calendar.month}
                                onChange={goMonth}
                            />
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => goMonth(pulse.today.slice(0, 7))}
                            >
                                Today
                            </Button>
                            <div className="ml-auto flex flex-wrap gap-1.5">
                                {LAYERS.map(([k, label]) => (
                                    <button
                                        key={k}
                                        type="button"
                                        aria-pressed={layers.has(k)}
                                        onClick={() => toggle(k)}
                                        className={cn(
                                            'rounded-full border px-2.5 py-1 text-xs transition',
                                            layers.has(k)
                                                ? 'border-transparent bg-primary text-primary-foreground'
                                                : 'text-muted-foreground hover:bg-muted',
                                        )}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <div className="min-w-[640px]">
                                <div className="mb-1 grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground">
                                    {WEEKDAYS.map((d) => (
                                        <div key={d}>{d}</div>
                                    ))}
                                </div>
                                <div className="grid grid-cols-7 gap-1">
                                    {Array.from({ length: lead }).map(
                                        (_, i) => (
                                            <div key={`e${i}`} />
                                        ),
                                    )}
                                    {calendar.days.map((d) => (
                                        <Cell
                                            key={d.date}
                                            day={d}
                                            layers={layers}
                                            today={d.date === pulse.today}
                                            onOpen={() => setSelected(d.date)}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                        <p className="mt-3 text-xs text-muted-foreground">
                            Click any day to see everyone on leave, approve
                            requests, check lunch counts, mark a holiday or add
                            a reminder.
                        </p>
                    </section>

                    <div className="space-y-4">
                        <Card title="Today's pulse">
                            {pulse.off_day ? (
                                <p className="text-sm text-muted-foreground">
                                    Off day, nobody is expected.
                                </p>
                            ) : (
                                <>
                                    <div className="flex h-3 overflow-hidden rounded-full bg-muted">
                                        <div
                                            className="bg-emerald-500"
                                            style={{
                                                width: pct(pulse.present),
                                            }}
                                        />
                                        <div
                                            className="bg-blue-400"
                                            style={{
                                                width: pct(
                                                    pulse.on_leave.length,
                                                ),
                                            }}
                                        />
                                        <div
                                            className="bg-rose-400"
                                            style={{ width: pct(pulse.absent) }}
                                        />
                                    </div>
                                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                        <span>
                                            <i className="mr-1 inline-block size-2 rounded-full bg-emerald-500" />
                                            Present {pulse.present}
                                        </span>
                                        <span>
                                            <i className="mr-1 inline-block size-2 rounded-full bg-blue-400" />
                                            Leave {pulse.on_leave.length}
                                        </span>
                                        <span>
                                            <i className="mr-1 inline-block size-2 rounded-full bg-rose-400" />
                                            Not in {pulse.absent}
                                        </span>
                                    </div>
                                </>
                            )}
                            {pulse.late.length > 0 && (
                                <ul className="mt-3 space-y-1 text-sm">
                                    {pulse.late.map((l) => (
                                        <li
                                            key={l.id}
                                            className="flex justify-between"
                                        >
                                            <span>{l.name}</span>
                                            <span className="text-red-600 dark:text-red-400">
                                                in {l.check_in} · +{l.minutes}{' '}
                                                min
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Card>

                        <Card title="Needs your attention">
                            <div className="space-y-4 text-sm">
                                {pulse.attention.pending_leave.length === 0 &&
                                    pulse.attention.no_salary.length === 0 &&
                                    pulse.attention.overdue_reminders === 0 &&
                                    !(
                                        slip.eligible > 0 &&
                                        slip.published < slip.eligible
                                    ) && (
                                        <p className="text-muted-foreground">
                                            All clear 🎉
                                        </p>
                                    )}
                                {pulse.attention.pending_leave.map((l) => (
                                    <div
                                        key={l.id}
                                        className="flex items-center gap-2"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate font-medium">
                                                {l.name}{' '}
                                                <span className="font-normal text-muted-foreground">
                                                    · {l.type}
                                                </span>
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {fmtDate(l.start)}
                                                {l.end !== l.start &&
                                                    ` → ${fmtDate(l.end)}`}{' '}
                                                · {l.days} day(s)
                                            </div>
                                        </div>
                                        <Button
                                            size="sm"
                                            onClick={() =>
                                                patch(
                                                    `/admin/leave-requests/${l.id}`,
                                                    { status: 'approved' },
                                                )
                                            }
                                        >
                                            Approve
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                patch(
                                                    `/admin/leave-requests/${l.id}`,
                                                    {
                                                        status: 'rejected',
                                                        review_note:
                                                            prompt(
                                                                'Reason for rejection (optional)',
                                                            ) ?? '',
                                                    },
                                                )
                                            }
                                        >
                                            Reject
                                        </Button>
                                    </div>
                                ))}
                                {slip.eligible > 0 &&
                                    slip.published < slip.eligible && (
                                        <Link
                                            href={`/admin/payslips?month=${slip.month}`}
                                            className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-amber-900 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-100"
                                        >
                                            <span>
                                                {slip.eligible - slip.published}{' '}
                                                payslip(s) for {slip.month} not
                                                published
                                            </span>
                                            <ChevronRight className="size-4" />
                                        </Link>
                                    )}
                                {pulse.attention.no_salary.length > 0 && (
                                    <div className="rounded-lg bg-rose-50 px-3 py-2 text-rose-900 dark:bg-rose-950 dark:text-rose-100">
                                        <div className="font-medium">
                                            No salary structure (
                                            {pulse.attention.no_salary.length})
                                        </div>
                                        <div className="mt-1 flex flex-wrap gap-x-3 text-xs">
                                            {pulse.attention.no_salary.map(
                                                (u) => (
                                                    <Link
                                                        key={u.id}
                                                        href={`/admin/employees/${u.id}`}
                                                        className="underline"
                                                    >
                                                        {u.name}
                                                    </Link>
                                                ),
                                            )}
                                        </div>
                                    </div>
                                )}
                                {pulse.attention.overdue_reminders > 0 && (
                                    <div className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
                                        {pulse.attention.overdue_reminders}{' '}
                                        overdue reminder(s)
                                    </div>
                                )}
                            </div>
                        </Card>

                        <Card title="Coming up · 14 days">
                            {upcoming.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    Nothing scheduled.
                                </p>
                            ) : (
                                <ul className="space-y-2 text-sm">
                                    {upcoming.map((u, i) => (
                                        <li
                                            key={i}
                                            className="flex items-start gap-2"
                                        >
                                            <span>{UPCOMING_ICON[u.type]}</span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const m = u.date.slice(
                                                        0,
                                                        7,
                                                    );
                                                    if (m !== calendar.month) {
                                                        goMonth(m);
                                                    }
                                                    setSelected(u.date);
                                                }}
                                                className={cn(
                                                    'min-w-0 flex-1 text-left hover:underline',
                                                    u.done &&
                                                        'text-muted-foreground line-through',
                                                )}
                                            >
                                                {u.label}
                                            </button>
                                            <span className="shrink-0 text-xs text-muted-foreground">
                                                {fmtDate(u.date).replace(
                                                    /, \d{4}$/,
                                                    '',
                                                )}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Card>
                    </div>
                </div>
            </Page>
            {selectedDay && (
                <DayDialog
                    key={selectedDay.date}
                    day={selectedDay}
                    onClose={() => setSelected(null)}
                />
            )}
        </>
    );
}

AdminDashboard.layout = {
    breadcrumbs: [{ title: 'HR Dashboard', href: '/admin/dashboard' }],
};
