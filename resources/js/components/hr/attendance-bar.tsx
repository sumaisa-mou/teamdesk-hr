import { cn } from '@/lib/utils';

type Props = {
    checkIn: string | null;
    checkOut: string | null;
    isLate: boolean;
    lateMinutes: number;
    isEarlyOut: boolean;
    earlyMinutes: number;
};

/** One bar, two halves: left = entry, right = exit. Red when late / early, green when fine, grey when not yet recorded. */
export function AttendanceBar({
    checkIn,
    checkOut,
    isLate,
    lateMinutes,
    isEarlyOut,
    earlyMinutes,
}: Props) {
    const seg = (recorded: boolean, bad: boolean) =>
        !recorded ? 'bg-muted' : bad ? 'bg-red-500' : 'bg-green-500';

    return (
        <div className="space-y-2">
            <div
                className="flex h-3 gap-1 overflow-hidden rounded-full"
                role="img"
                aria-label="Attendance status"
            >
                <div
                    className={cn(
                        'flex-1 rounded-l-full',
                        seg(!!checkIn, isLate),
                    )}
                />
                <div
                    className={cn(
                        'flex-1 rounded-r-full',
                        seg(!!checkOut, isEarlyOut),
                    )}
                />
            </div>
            <div className="grid grid-cols-2 gap-1 text-xs">
                <span
                    className={cn(
                        !checkIn
                            ? 'text-muted-foreground'
                            : isLate
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-green-600 dark:text-green-400',
                    )}
                >
                    {!checkIn
                        ? 'Not checked in'
                        : isLate
                          ? `Late entry · ${lateMinutes} min`
                          : 'On time'}
                </span>
                <span
                    className={cn(
                        'text-right',
                        !checkOut
                            ? 'text-muted-foreground'
                            : isEarlyOut
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-green-600 dark:text-green-400',
                    )}
                >
                    {!checkOut
                        ? 'Not checked out'
                        : isEarlyOut
                          ? `Early out · ${earlyMinutes} min`
                          : 'Full shift'}
                </span>
            </div>
        </div>
    );
}
