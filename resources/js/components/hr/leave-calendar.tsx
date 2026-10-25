import { cn } from '@/lib/utils';
import { MonthNav } from '@/components/hr/ui';

export type CalendarData = {
    month: string;
    weekend_days: number[];
    holidays: { date: string; name: string }[];
    leaves: { start: string; end: string; type: string; status: string }[];
};

const LEAVE_TONE: Record<string, { cell: string; badge: string }> = {
    pending: {
        cell: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100',
        badge: 'bg-amber-500 text-white',
    },
    approved: {
        cell: 'border-green-300 bg-green-50 text-green-900 dark:border-green-800 dark:bg-green-950 dark:text-green-100',
        badge: 'bg-green-600 text-white',
    },
    rejected: {
        cell: 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100',
        badge: 'bg-red-600 text-white',
    },
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const iso = (y: number, m: number, d: number) =>
    `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export function LeaveCalendar({
    data,
    onMonthChange,
}: {
    data: CalendarData;
    onMonthChange: (m: string) => void;
}) {
    const [year, month] = data.month.split('-').map(Number);
    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const today = new Date();
    const todayIso = iso(
        today.getFullYear(),
        today.getMonth() + 1,
        today.getDate(),
    );

    const cells: (number | null)[] = [
        ...Array(firstWeekday).fill(null),
        ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];

    return (
        <div className="space-y-3">
            <MonthNav month={data.month} onChange={onMonthChange} />
            <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
                {WEEKDAYS.map((d) => (
                    <div key={d}>{d}</div>
                ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
                {cells.map((day, i) => {
                    if (day === null) return <div key={`e${i}`} />;
                    const date = iso(year, month, day);
                    const holiday = data.holidays.find((h) => h.date === date);
                    const leave = data.leaves.find(
                        (l) => date >= l.start && date <= l.end,
                    );
                    const isoWeekday =
                        ((new Date(year, month - 1, day).getDay() + 6) % 7) + 1;
                    const weekend = data.weekend_days.includes(isoWeekday);

                    const first =
                        leave &&
                        (date === leave.start ||
                            day === 1 ||
                            new Date(year, month - 1, day).getDay() === 0);
                    const tone =
                        leave && !holiday ? LEAVE_TONE[leave.status] : null;

                    return (
                        <div
                            key={date}
                            title={
                                holiday?.name ??
                                (leave
                                    ? `${leave.type} (${leave.status})`
                                    : undefined)
                            }
                            className={cn(
                                'flex min-h-14 flex-col items-center justify-between rounded-md border border-transparent p-1 text-sm',
                                weekend && 'bg-muted/60 text-muted-foreground',
                                holiday &&
                                    'bg-purple-100 font-medium text-purple-800 dark:bg-purple-950 dark:text-purple-200',
                                tone?.cell,
                                date === todayIso && 'ring-2 ring-primary',
                            )}
                        >
                            <span>{day}</span>
                            {tone && first && (
                                <span
                                    className={cn(
                                        'rounded px-1 text-[10px] leading-4 font-semibold tracking-wide uppercase',
                                        tone.badge,
                                    )}
                                >
                                    {leave!.status}
                                </span>
                            )}
                        </div>
                    );
                })}
            </div>
            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                    <i className="size-3 rounded bg-muted" /> Weekly off
                </span>
                <span className="flex items-center gap-1">
                    <i className="size-3 rounded bg-purple-200 dark:bg-purple-900" />{' '}
                    Holiday
                </span>
                <span className="flex items-center gap-1">
                    <i className="size-3 rounded bg-amber-400" /> Pending
                </span>
                <span className="flex items-center gap-1">
                    <i className="size-3 rounded bg-green-500" /> Approved
                </span>
                <span className="flex items-center gap-1">
                    <i className="size-3 rounded bg-red-500" /> Rejected
                </span>
            </div>
            {data.holidays.length > 0 && (
                <ul className="space-y-1 text-sm">
                    {data.holidays.map((h) => (
                        <li key={h.date} className="flex justify-between">
                            <span>{h.name}</span>
                            <span className="text-muted-foreground">
                                {h.date.slice(5)}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
