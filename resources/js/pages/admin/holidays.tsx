import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Field, Page, PageTitle, Table, fmtDate } from '@/components/hr/ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const DAYS = [
    [1, 'Mon'],
    [2, 'Tue'],
    [3, 'Wed'],
    [4, 'Thu'],
    [5, 'Fri'],
    [6, 'Sat'],
    [7, 'Sun'],
] as const;

function WeekendCard({ days }: { days: number[] }) {
    const [picked, setPicked] = useState<number[]>(days);
    const [busy, setBusy] = useState(false);
    const same =
        picked.length === days.length && picked.every((d) => days.includes(d));
    const toggle = (d: number) =>
        setPicked((p) =>
            p.includes(d) ? p.filter((x) => x !== d) : [...p, d],
        );

    return (
        <Card>
            <CardContent className="space-y-3">
                <div>
                    <h2 className="font-semibold">Weekly off days</h2>
                    <p className="text-sm text-muted-foreground">
                        Tap the days your office is closed every week, e.g.
                        Friday + Saturday or Saturday + Sunday.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {DAYS.map(([n, label]) => (
                        <button
                            key={n}
                            type="button"
                            aria-pressed={picked.includes(n)}
                            onClick={() => toggle(n)}
                            className={cn(
                                'w-16 rounded-xl border-2 py-2 text-sm font-medium transition',
                                picked.includes(n)
                                    ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200'
                                    : 'hover:bg-muted',
                            )}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-3">
                    <Button
                        disabled={busy || same}
                        onClick={() => {
                            setBusy(true);
                            router.put(
                                '/admin/settings/weekend',
                                { days: picked },
                                {
                                    preserveScroll: true,
                                    onFinish: () => setBusy(false),
                                },
                            );
                        }}
                    >
                        Save weekly off days
                    </Button>
                    <span className="text-xs text-muted-foreground">
                        Used for the calendar, leave counting, attendance, lunch
                        counts and new payslips. Published payslips don't
                        change.
                    </span>
                </div>
            </CardContent>
        </Card>
    );
}

export default function Holidays({
    holidays,
    weekend_days,
}: {
    holidays: { id: number; date: string; name: string }[];
    weekend_days: number[];
}) {
    const form = useForm({ date: '', name: '' });

    return (
        <>
            <Head title="Holidays" />
            <Page className="max-w-3xl">
                <PageTitle
                    title="Holidays & weekend"
                    description="Weekly off days and public holidays appear on every employee's calendar and are skipped when counting leave days."
                />
                <WeekendCard key={weekend_days.join(',')} days={weekend_days} />
                <Card>
                    <CardContent>
                        <form
                            className="grid items-end gap-3 sm:grid-cols-[1fr_2fr_auto]"
                            onSubmit={(e) => {
                                e.preventDefault();
                                form.post('/admin/holidays', {
                                    preserveScroll: true,
                                    onSuccess: () => form.reset(),
                                });
                            }}
                        >
                            <Field
                                label="Date"
                                name="date"
                                type="date"
                                required
                                value={form.data.date}
                                onChange={(e) =>
                                    form.setData('date', e.target.value)
                                }
                                error={form.errors.date}
                            />
                            <Field
                                label="Name"
                                name="name"
                                required
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                                error={form.errors.name}
                            />
                            <Button type="submit" disabled={form.processing}>
                                Add
                            </Button>
                        </form>
                    </CardContent>
                </Card>
                <Table head={['Date', 'Holiday', '']}>
                    {holidays.map((h) => (
                        <tr key={h.id}>
                            <td className="px-3 py-2">{fmtDate(h.date)}</td>
                            <td className="px-3 py-2">{h.name}</td>
                            <td className="px-3 py-2 text-right">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                        confirm('Remove this holiday?') &&
                                        router.delete(
                                            `/admin/holidays/${h.id}`,
                                            { preserveScroll: true },
                                        )
                                    }
                                >
                                    Remove
                                </Button>
                            </td>
                        </tr>
                    ))}
                </Table>
            </Page>
        </>
    );
}

Holidays.layout = {
    breadcrumbs: [{ title: 'Holidays', href: '/admin/holidays' }],
};
