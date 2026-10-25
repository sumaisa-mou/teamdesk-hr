import { router } from '@inertiajs/react';
import { LogIn, LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AttendanceBar } from '@/components/hr/attendance-bar';

export type TodayData = {
    check_in: string | null;
    check_out: string | null;
    is_late: boolean;
    late_minutes: number;
    is_early_out: boolean;
    early_minutes: number;
    shift_start: string;
    shift_end: string;
    grace_minutes: number;
    is_open: boolean;
    is_off_day: boolean;
};

function useClock() {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(id);
    }, []);
    return now;
}

export function CheckInCard({ today }: { today: TodayData }) {
    const now = useClock();
    const post = (url: string) =>
        router.post(url, {}, { preserveScroll: true });
    const time = now.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    });

    return (
        <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-900 px-5 py-5 text-center text-white">
                <div className="text-xs tracking-widest text-indigo-200 uppercase">
                    {now.toLocaleDateString(undefined, {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                    })}
                </div>
                <div className="mt-1 font-mono text-5xl font-semibold tabular-nums">
                    {time}
                    <span className="ml-1 align-top text-lg text-indigo-300">
                        {String(now.getSeconds()).padStart(2, '0')}
                    </span>
                </div>
                <div className="mt-1 text-xs text-indigo-200">
                    Shift {today.shift_start} – {today.shift_end}
                    {today.is_off_day && ' · Off day'}
                </div>
            </div>
            <div className="space-y-4 p-5">
                <div className="grid grid-cols-2 gap-3">
                    <button
                        type="button"
                        disabled={today.is_open}
                        onClick={() => post('/attendance/check-in')}
                        className="flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <LogIn className="size-4" /> Check in
                    </button>
                    <button
                        type="button"
                        disabled={
                            !today.check_in ||
                            (!today.is_open && !!today.check_out)
                        }
                        onClick={() => post('/attendance/check-out')}
                        className="flex items-center justify-center gap-2 rounded-lg bg-rose-500 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <LogOut className="size-4" /> Check out
                    </button>
                </div>
                <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="rounded-lg bg-muted px-3 py-2">
                        <div className="text-[11px] tracking-wide text-muted-foreground uppercase">
                            In
                        </div>
                        <div className="font-mono text-lg font-semibold tabular-nums">
                            {today.check_in ?? '--:--'}
                        </div>
                    </div>
                    <div className="rounded-lg bg-muted px-3 py-2">
                        <div className="text-[11px] tracking-wide text-muted-foreground uppercase">
                            Out
                        </div>
                        <div className="font-mono text-lg font-semibold tabular-nums">
                            {today.check_out ?? '--:--'}
                        </div>
                    </div>
                </div>
                <AttendanceBar
                    checkIn={today.check_in}
                    checkOut={today.check_out}
                    isLate={today.is_late}
                    lateMinutes={today.late_minutes}
                    isEarlyOut={today.is_early_out}
                    earlyMinutes={today.early_minutes}
                />
                <p className="text-center text-[11px] text-muted-foreground">
                    Late after {today.grace_minutes} min grace · red = late /
                    early, green = on track
                </p>
            </div>
        </div>
    );
}
