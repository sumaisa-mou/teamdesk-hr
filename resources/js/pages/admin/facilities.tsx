import { Head, router, useForm } from '@inertiajs/react';
import { Lock, Plus, Sparkles, Unlock } from 'lucide-react';
import { useState } from 'react';
import {
    Field,
    MonthNav,
    NativeSelect,
    Page,
    PageTitle,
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

type Facility = {
    id: number;
    name: string;
    description: string | null;
    kind: 'daily' | 'monthly';
    group_size: number;
    unit_cost: number | null;
    leave_reduces: boolean;
    color: string;
    is_active: boolean;
    headline: number | null;
};
type Person = { id: number; name: string };
type Day = {
    date: string;
    weekday: string;
    off_reason: string | null;
    enrolled: number;
    on_leave: (Person & { type: string })[];
    pending_leave: Person[];
    people: Person[];
    units: number;
    min_units: number;
    cost: number | null;
};
type HistoryRow = {
    month: string;
    label: string;
    in_progress: boolean;
    units: number;
    cost: number | null;
    people: {
        id: number;
        name: string;
        meals: number;
        leave_days: number;
        cost: number | null;
    }[];
};
type Daily = {
    day: Day;
    history: HistoryRow[];
    forecast: Pick<
        Day,
        'date' | 'weekday' | 'off_reason' | 'units' | 'min_units' | 'enrolled'
    >[];
    month: {
        label: string;
        units_to_date: number;
        units_projected: number;
        cost_to_date: number | null;
        cost_projected: number | null;
    };
};
type Member = { id: number; name: string; away: boolean };
type Group = {
    id: number | null;
    auto: boolean;
    color: string | null;
    members: Member[];
};
type Board = { groups: Group[]; units: number; sizes: number[] };
type Monthly = {
    label: string;
    month: string;
    enrolled: number;
    using: number;
    away_all_month: Person[];
    units: number;
    cost: number | null;
    groups: Group[];
};
type Props = {
    facilities: Facility[];
    selectedId: number | null;
    detail: Daily | Monthly | null;
    members: (Person & { designation: string | null; enrolled: boolean })[];
    board: Board | null;
    date: string;
    month: string;
};

const TONES: Record<
    string,
    { dot: string; solid: string; soft: string; text: string }
> = {
    indigo: {
        dot: 'bg-indigo-500',
        solid: 'from-indigo-600 to-indigo-500',
        soft: 'bg-indigo-100 dark:bg-indigo-950',
        text: 'text-indigo-700 dark:text-indigo-300',
    },
    emerald: {
        dot: 'bg-emerald-500',
        solid: 'from-emerald-600 to-emerald-500',
        soft: 'bg-emerald-100 dark:bg-emerald-950',
        text: 'text-emerald-700 dark:text-emerald-300',
    },
    amber: {
        dot: 'bg-amber-500',
        solid: 'from-amber-500 to-orange-500',
        soft: 'bg-amber-100 dark:bg-amber-950',
        text: 'text-amber-700 dark:text-amber-300',
    },
    rose: {
        dot: 'bg-rose-500',
        solid: 'from-rose-600 to-rose-500',
        soft: 'bg-rose-100 dark:bg-rose-950',
        text: 'text-rose-700 dark:text-rose-300',
    },
    sky: {
        dot: 'bg-sky-500',
        solid: 'from-sky-600 to-sky-500',
        soft: 'bg-sky-100 dark:bg-sky-950',
        text: 'text-sky-700 dark:text-sky-300',
    },
    violet: {
        dot: 'bg-violet-500',
        solid: 'from-violet-600 to-fuchsia-500',
        soft: 'bg-violet-100 dark:bg-violet-950',
        text: 'text-violet-700 dark:text-violet-300',
    },
};
const tone = (c: string) => TONES[c] ?? TONES.indigo;

const go = (params: Record<string, string | number | undefined>) =>
    router.get('/admin/facilities', params, {
        preserveScroll: true,
        preserveState: false,
    });

const PAIR_TONES: Record<string, { card: string; dot: string; chip: string }> =
    {
        sky: {
            card: 'border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-100',
            dot: 'bg-sky-300',
            chip: 'bg-sky-200/70 dark:bg-sky-900',
        },
        mint: {
            card: 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100',
            dot: 'bg-emerald-300',
            chip: 'bg-emerald-200/70 dark:bg-emerald-900',
        },
        lavender: {
            card: 'border-violet-200 bg-violet-50 text-violet-950 dark:border-violet-900 dark:bg-violet-950/50 dark:text-violet-100',
            dot: 'bg-violet-300',
            chip: 'bg-violet-200/70 dark:bg-violet-900',
        },
        peach: {
            card: 'border-orange-200 bg-orange-50 text-orange-950 dark:border-orange-900 dark:bg-orange-950/50 dark:text-orange-100',
            dot: 'bg-orange-300',
            chip: 'bg-orange-200/70 dark:bg-orange-900',
        },
        rose: {
            card: 'border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-100',
            dot: 'bg-rose-300',
            chip: 'bg-rose-200/70 dark:bg-rose-900',
        },
        lemon: {
            card: 'border-yellow-200 bg-yellow-50 text-yellow-950 dark:border-yellow-900 dark:bg-yellow-950/50 dark:text-yellow-100',
            dot: 'bg-yellow-300',
            chip: 'bg-yellow-200/70 dark:bg-yellow-900',
        },
        aqua: {
            card: 'border-teal-200 bg-teal-50 text-teal-950 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-100',
            dot: 'bg-teal-300',
            chip: 'bg-teal-200/70 dark:bg-teal-900',
        },
        blush: {
            card: 'border-pink-200 bg-pink-50 text-pink-950 dark:border-pink-900 dark:bg-pink-950/50 dark:text-pink-100',
            dot: 'bg-pink-300',
            chip: 'bg-pink-200/70 dark:bg-pink-900',
        },
    };
const NEUTRAL = {
    card: 'border-dashed border-muted-foreground/40 bg-muted/40',
    dot: 'bg-muted-foreground/40',
    chip: 'bg-muted',
};
const pairTone = (c: string | null) => (c && PAIR_TONES[c]) || NEUTRAL;
const initials = (name: string) =>
    name
        .split(' ')
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

function PairCard({
    g,
    index,
    onClick,
}: {
    g: Group;
    index: number;
    onClick?: () => void;
}) {
    const t = pairTone(g.color);
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={!onClick}
            className={cn(
                'group relative flex flex-col gap-2 rounded-2xl border-2 p-3 text-left transition enabled:hover:-translate-y-0.5 enabled:hover:shadow-md',
                t.card,
            )}
        >
            <div className="flex items-center justify-between text-[11px] font-medium tracking-wide uppercase opacity-70">
                <span>
                    {g.members.length > 1
                        ? `Pair ${index + 1}`
                        : `Solo ${index + 1}`}
                </span>
                {g.auto ? (
                    <span className="flex items-center gap-1">
                        <Sparkles className="size-3" /> suggested
                    </span>
                ) : (
                    <span className="flex items-center gap-1">
                        <Lock className="size-3" /> locked
                    </span>
                )}
            </div>
            <div className="space-y-1.5">
                {g.members.map((m) => (
                    <div
                        key={m.id}
                        className={cn(
                            'flex items-center gap-2 text-sm',
                            m.away && 'line-through opacity-50',
                        )}
                    >
                        <span
                            className={cn(
                                'flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold',
                                t.chip,
                            )}
                        >
                            {initials(m.name)}
                        </span>
                        <span className="truncate font-medium">{m.name}</span>
                    </div>
                ))}
            </div>
            {onClick && (
                <span className="absolute top-8 right-3 text-[11px] opacity-0 transition group-hover:opacity-70">
                    {g.auto ? 'Lock' : 'Edit'}
                </span>
            )}
        </button>
    );
}

type DialogState = { group: Group | null; preselect: number[] } | null;

function PairDialog({
    f,
    board,
    state,
    onClose,
}: {
    f: Facility;
    board: Board;
    state: DialogState;
    onClose: () => void;
}) {
    const editing = state?.group && !state.group.auto ? state.group : null;
    const pool: Person[] = [
        ...(editing ? editing.members : []),
        ...board.groups.filter((g) => g.auto).flatMap((g) => g.members),
    ].map((m) => ({ id: m.id, name: m.name }));
    const [picked, setPicked] = useState<number[]>(
        state?.preselect ?? editing?.members.map((m) => m.id) ?? [],
    );
    const [color, setColor] = useState<string>(editing?.color ?? 'sky');
    const [busy, setBusy] = useState(false);
    const full = picked.length >= f.group_size;
    const base = `/admin/facilities/${f.id}/groups`;
    const done = {
        preserveScroll: true,
        onFinish: () => setBusy(false),
        onSuccess: onClose,
    };
    const names = pool.filter((p) => picked.includes(p.id));
    const t = pairTone(color);

    const toggle = (id: number) =>
        setPicked((p) =>
            p.includes(id)
                ? p.filter((x) => x !== id)
                : p.length < f.group_size
                  ? [...p, id]
                  : p,
        );
    const save = () => {
        setBusy(true);
        if (editing) {
            router.patch(
                `${base}/${editing.id}`,
                { user_ids: picked, color },
                done,
            );
        } else {
            router.post(base, { user_ids: picked, color }, done);
        }
    };

    return (
        <Dialog open={state !== null} onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="max-w-lg">
                <DialogHeader>
                    <DialogTitle>
                        {editing ? 'Edit pair' : 'Make a pair'}
                    </DialogTitle>
                    <DialogDescription>
                        Pick {f.group_size} people who share one {f.name} unit.{' '}
                        {picked.length}/{f.group_size} selected.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1">
                    {pool.length === 0 && (
                        <p className="col-span-2 py-4 text-center text-sm text-muted-foreground">
                            Everyone is already in a locked pair.
                        </p>
                    )}
                    {pool.map((p) => {
                        const on = picked.includes(p.id);
                        return (
                            <button
                                key={p.id}
                                type="button"
                                disabled={!on && full}
                                onClick={() => toggle(p.id)}
                                className={cn(
                                    'flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-sm transition disabled:opacity-40',
                                    on
                                        ? cn(t.card, 'scale-[1.02] shadow-sm')
                                        : 'hover:bg-muted',
                                )}
                            >
                                <span
                                    className={cn(
                                        'flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold',
                                        on ? t.chip : 'bg-muted',
                                    )}
                                >
                                    {initials(p.name)}
                                </span>
                                <span className="truncate font-medium">
                                    {p.name}
                                </span>
                            </button>
                        );
                    })}
                </div>

                <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                        Colour
                    </span>
                    {Object.keys(PAIR_TONES).map((c) => (
                        <button
                            key={c}
                            type="button"
                            aria-label={c}
                            onClick={() => setColor(c)}
                            className={cn(
                                'size-6 rounded-full border border-black/5',
                                PAIR_TONES[c].dot,
                                color === c &&
                                    'ring-2 ring-foreground/60 ring-offset-2',
                            )}
                        />
                    ))}
                </div>

                <div
                    className={cn(
                        'rounded-xl border-2 px-4 py-3 text-sm transition',
                        picked.length ? t.card : NEUTRAL.card,
                    )}
                >
                    {picked.length ? (
                        <span className="font-medium">
                            {names.map((n) => n.name).join(' + ')}
                        </span>
                    ) : (
                        <span className="text-muted-foreground">
                            Preview appears as you pick people
                        </span>
                    )}
                    {picked.length > 0 && picked.length < f.group_size && (
                        <span className="ml-2 text-xs opacity-70">
                            (will be a solo unit)
                        </span>
                    )}
                </div>

                <div className="flex items-center justify-between gap-2">
                    {editing ? (
                        <Button
                            type="button"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => {
                                setBusy(true);
                                router.delete(`${base}/${editing.id}`, done);
                            }}
                        >
                            <Unlock /> Unpair
                        </Button>
                    ) : (
                        <span />
                    )}
                    <div className="flex gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            disabled={busy || picked.length === 0}
                            onClick={save}
                        >
                            <Lock />{' '}
                            {editing
                                ? 'Save pair'
                                : full
                                  ? 'Lock pair'
                                  : 'Lock as solo'}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function PairsBoard({ f, board }: { f: Facility; board: Board }) {
    const [dialog, setDialog] = useState<DialogState>(null);
    const hasAuto = board.groups.some((g) => g.auto);
    const people = board.sizes.reduce((a, b) => a + b, 0);
    const noun = f.group_size === 2 ? 'pair' : 'team';

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm">
                <div>
                    <div className="text-sm font-semibold">
                        {people} people → {board.units}{' '}
                        {board.units === 1 ? 'unit' : 'units'}
                    </div>
                    <div className="text-xs text-muted-foreground">
                        {board.sizes.join(' + ') || '—'} · up to {f.group_size}{' '}
                        per {noun}
                    </div>
                </div>
                <div className="ml-auto flex gap-2">
                    {hasAuto && (
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                                router.post(
                                    `/admin/facilities/${f.id}/groups/auto`,
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                        >
                            <Sparkles /> Lock all suggested
                        </Button>
                    )}
                    <Button
                        size="sm"
                        onClick={() =>
                            setDialog({ group: null, preselect: [] })
                        }
                        disabled={!hasAuto}
                    >
                        <Plus /> Pair
                    </Button>
                </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {board.groups.map((g, i) => (
                    <PairCard
                        key={g.id ?? `auto-${i}`}
                        g={g}
                        index={i}
                        onClick={() =>
                            setDialog({
                                group: g,
                                preselect: g.auto
                                    ? g.members.map((m) => m.id)
                                    : [],
                            })
                        }
                    />
                ))}
            </div>
            {board.groups.length === 0 && (
                <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                    No enrolled people yet.
                </p>
            )}
            <p className="text-xs text-muted-foreground">
                Locked {noun}s keep their colour and members. Dashed cards are
                suggestions made from people not paired yet, so a leftover
                person becomes a solo unit.
            </p>

            {dialog && (
                <PairDialog
                    key={
                        dialog.group?.id ?? `new-${dialog.preselect.join('-')}`
                    }
                    f={f}
                    board={board}
                    state={dialog}
                    onClose={() => setDialog(null)}
                />
            )}
        </div>
    );
}

function Chip({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <span
            className={cn(
                'inline-block rounded-full px-2.5 py-1 text-xs',
                className,
            )}
        >
            {children}
        </span>
    );
}

function DailyView({ f, data }: { f: Facility; data: Daily }) {
    const t = tone(f.color);
    const { day, forecast, month } = data;
    const max = Math.max(1, ...forecast.map((d) => d.units));
    const shift = (n: number) => {
        const d = new Date(day.date + 'T00:00:00');
        d.setDate(d.getDate() + n);
        go({
            facility: f.id,
            date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
        });
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
                <Button size="sm" variant="outline" onClick={() => shift(-1)}>
                    ‹
                </Button>
                <input
                    type="date"
                    value={day.date}
                    onChange={(e) =>
                        e.target.value &&
                        go({ facility: f.id, date: e.target.value })
                    }
                    className="h-8 rounded-md border bg-transparent px-2 text-sm"
                />
                <Button size="sm" variant="outline" onClick={() => shift(1)}>
                    ›
                </Button>
                <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => go({ facility: f.id })}
                >
                    Today
                </Button>
                <span className="ml-auto text-muted-foreground">
                    {fmtDate(day.date)} · {day.weekday}
                </span>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
                <div
                    className={cn(
                        'rounded-2xl bg-gradient-to-br p-5 text-white shadow-sm md:col-span-1',
                        t.solid,
                    )}
                >
                    <div className="text-xs tracking-widest uppercase opacity-80">
                        {f.name} needed
                    </div>
                    <div className="mt-1 text-6xl font-semibold tabular-nums">
                        {day.units}
                    </div>
                    {day.off_reason ? (
                        <div className="mt-2 text-sm opacity-90">
                            None · {day.off_reason}
                        </div>
                    ) : (
                        <div className="mt-2 space-y-0.5 text-sm opacity-90">
                            <div>
                                {day.enrolled} enrolled
                                {f.leave_reduces &&
                                    ` − ${day.on_leave.length} on leave`}
                                {f.group_size > 1 &&
                                    ` · ${f.group_size} per unit`}
                            </div>
                            {day.cost !== null && (
                                <div>Cost {money(day.cost)}</div>
                            )}
                            {day.pending_leave.length > 0 && (
                                <div>
                                    Could drop to {day.min_units} if pending
                                    leave is approved
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="rounded-2xl border bg-card p-5 shadow-sm md:col-span-2">
                    <h3 className="mb-3 text-sm font-semibold">Next 7 days</h3>
                    <div className="flex h-32 items-end gap-2">
                        {forecast.map((d) => (
                            <button
                                key={d.date}
                                type="button"
                                onClick={() =>
                                    go({ facility: f.id, date: d.date })
                                }
                                className="group flex h-full flex-1 flex-col items-center justify-end gap-1 text-xs"
                                title={
                                    d.off_reason ??
                                    `${d.units} (min ${d.min_units})`
                                }
                            >
                                <span className="font-medium tabular-nums">
                                    {d.off_reason ? '–' : d.units}
                                </span>
                                <div className="flex w-full flex-1 items-end">
                                    <div
                                        className={cn(
                                            'relative w-full overflow-hidden rounded-t-md',
                                            d.off_reason ? 'bg-muted' : t.soft,
                                        )}
                                        style={{
                                            height: d.off_reason
                                                ? '8%'
                                                : `${Math.max(8, (d.units / max) * 100)}%`,
                                        }}
                                    >
                                        {!d.off_reason && (
                                            <div
                                                className={cn(
                                                    'absolute inset-x-0 bottom-0 bg-gradient-to-t',
                                                    t.solid,
                                                )}
                                                style={{
                                                    height: `${d.units ? (d.min_units / d.units) * 100 : 0}%`,
                                                }}
                                            />
                                        )}
                                    </div>
                                </div>
                                <span
                                    className={cn(
                                        'text-muted-foreground',
                                        d.date === day.date &&
                                            'font-semibold text-foreground',
                                    )}
                                >
                                    {d.weekday}
                                </span>
                            </button>
                        ))}
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                        Solid = confirmed. Lighter top = people with pending
                        leave who may not need it.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {[
                    [`${month.label} so far`, month.units_to_date],
                    [`${month.label} projected`, month.units_projected],
                    [
                        'Cost so far',
                        month.cost_to_date === null
                            ? '—'
                            : money(month.cost_to_date),
                    ],
                    [
                        'Cost projected',
                        month.cost_projected === null
                            ? '—'
                            : money(month.cost_projected),
                    ],
                ].map(([label, value]) => (
                    <div
                        key={label as string}
                        className="rounded-xl border bg-card p-3 text-center shadow-sm"
                    >
                        <div className="text-xl font-semibold tabular-nums">
                            {value}
                        </div>
                        <div className="text-xs text-muted-foreground">
                            {label}
                        </div>
                    </div>
                ))}
            </div>

            <MonthlyTable f={f} rows={data.history} />
        </div>
    );
}

function MonthlyTable({ f, rows }: { f: Facility; rows: HistoryRow[] }) {
    const [open, setOpen] = useState<HistoryRow | null>(null);
    const t = tone(f.color);
    const hasCost = f.unit_cost !== null;

    return (
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold">
                    Monthly {f.name.toLowerCase()} · last 12 months
                </h3>
                <span className="text-xs text-muted-foreground">
                    Click a month for the employee breakdown
                </span>
            </div>
            <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                    <thead className="bg-muted/50 text-left text-xs text-muted-foreground uppercase">
                        <tr>
                            <th className="px-3 py-2 font-medium">Month</th>
                            <th className="px-3 py-2 text-right font-medium">
                                Total {f.name.toLowerCase()}
                            </th>
                            <th className="px-3 py-2 text-right font-medium">
                                Total cost
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {rows.map((r) => (
                            <tr
                                key={r.month}
                                onClick={() => setOpen(r)}
                                className="cursor-pointer transition hover:bg-muted/50"
                            >
                                <td className="px-3 py-2.5 font-medium">
                                    {r.label}
                                    {r.in_progress && (
                                        <span
                                            className={cn(
                                                'ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase',
                                                t.soft,
                                                t.text,
                                            )}
                                        >
                                            in progress
                                        </span>
                                    )}
                                </td>
                                <td className="px-3 py-2.5 text-right tabular-nums">
                                    {r.units}
                                </td>
                                <td className="px-3 py-2.5 text-right tabular-nums">
                                    {r.cost === null ? '—' : money(r.cost)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {!hasCost && (
                <p className="mt-2 text-xs text-muted-foreground">
                    Set a cost per unit in Settings to see costs.
                </p>
            )}

            <Dialog
                open={open !== null}
                onOpenChange={(o) => !o && setOpen(null)}
            >
                <DialogContent className="max-w-lg">
                    {open && (
                        <>
                            <DialogHeader>
                                <DialogTitle>
                                    {f.name} · {open.label}
                                </DialogTitle>
                                <DialogDescription>
                                    {open.units} total
                                    {open.cost !== null &&
                                        ` · ${money(open.cost)}`}
                                    {open.in_progress &&
                                        ' · projected to month end'}
                                </DialogDescription>
                            </DialogHeader>
                            <div className="max-h-96 overflow-y-auto rounded-lg border">
                                <table className="w-full text-sm">
                                    <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2 font-medium">
                                                Employee
                                            </th>
                                            <th className="px-3 py-2 text-right font-medium">
                                                {f.name}
                                            </th>
                                            <th className="px-3 py-2 text-right font-medium">
                                                On leave
                                            </th>
                                            <th className="px-3 py-2 text-right font-medium">
                                                Cost
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {open.people.map((p) => (
                                            <tr key={p.id}>
                                                <td className="px-3 py-2 font-medium">
                                                    {p.name}
                                                </td>
                                                <td className="px-3 py-2 text-right tabular-nums">
                                                    {p.meals}
                                                </td>
                                                <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">
                                                    {p.leave_days || '—'}
                                                </td>
                                                <td className="px-3 py-2 text-right tabular-nums">
                                                    {p.cost === null
                                                        ? '—'
                                                        : money(p.cost)}
                                                </td>
                                            </tr>
                                        ))}
                                        {open.people.length === 0 && (
                                            <tr>
                                                <td
                                                    colSpan={4}
                                                    className="px-3 py-6 text-center text-muted-foreground"
                                                >
                                                    No data for this month.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                    {open.people.length > 0 && (
                                        <tfoot className="bg-muted/50 font-semibold">
                                            <tr>
                                                <td className="px-3 py-2">
                                                    Total
                                                </td>
                                                <td className="px-3 py-2 text-right tabular-nums">
                                                    {open.people.reduce(
                                                        (a, p) => a + p.meals,
                                                        0,
                                                    )}
                                                </td>
                                                <td className="px-3 py-2 text-right tabular-nums">
                                                    {open.people.reduce(
                                                        (a, p) =>
                                                            a + p.leave_days,
                                                        0,
                                                    ) || '—'}
                                                </td>
                                                <td className="px-3 py-2 text-right tabular-nums">
                                                    {open.cost === null
                                                        ? '—'
                                                        : money(
                                                              open.people.reduce(
                                                                  (a, p) =>
                                                                      a +
                                                                      (p.cost ??
                                                                          0),
                                                                  0,
                                                              ),
                                                          )}
                                                </td>
                                            </tr>
                                        </tfoot>
                                    )}
                                </table>
                            </div>
                            {f.group_size > 1 && (
                                <p className="text-xs text-muted-foreground">
                                    Cost per person is their share of a unit
                                    shared by {f.group_size}.
                                </p>
                            )}
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}

function MonthlyView({ f, data }: { f: Facility; data: Monthly }) {
    const t = tone(f.color);

    return (
        <div className="space-y-4">
            <MonthNav
                month={data.month}
                onChange={(m) => go({ facility: f.id, month: m })}
            />
            <div className="grid gap-4 md:grid-cols-3">
                <div
                    className={cn(
                        'rounded-2xl bg-gradient-to-br p-5 text-white shadow-sm',
                        t.solid,
                    )}
                >
                    <div className="text-xs tracking-widest uppercase opacity-80">
                        {f.name} · {data.label}
                    </div>
                    <div className="mt-1 text-6xl font-semibold tabular-nums">
                        {data.units}
                    </div>
                    <div className="mt-2 space-y-0.5 text-sm opacity-90">
                        <div>
                            {data.using} people
                            {f.group_size > 1
                                ? ` · ${f.group_size} share one`
                                : ''}
                        </div>
                        {data.cost !== null && (
                            <div>Cost {money(data.cost)}</div>
                        )}
                    </div>
                </div>
                <div className="rounded-2xl border bg-card p-5 shadow-sm md:col-span-2">
                    <h3 className="mb-3 text-sm font-semibold">
                        {f.group_size > 1 ? 'Who shares what' : 'Who has one'}
                    </h3>
                    {data.groups.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Nobody enrolled.
                        </p>
                    ) : (
                        <div className="grid gap-3 sm:grid-cols-2">
                            {data.groups.map((g, i) => (
                                <PairCard
                                    key={g.id ?? `a${i}`}
                                    g={g}
                                    index={i}
                                />
                            ))}
                        </div>
                    )}
                    {f.group_size > 1 && (
                        <p className="mt-2 text-[11px] text-muted-foreground">
                            Manage pairs in the Pairs tab. Dashed cards are not
                            locked yet.
                        </p>
                    )}
                </div>
            </div>
            {data.away_all_month.length > 0 && (
                <div className="rounded-2xl border bg-card p-5 shadow-sm">
                    <h3 className="mb-2 text-sm font-semibold">
                        On leave all month (not counted)
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {data.away_all_month.map((p) => (
                            <Chip
                                key={p.id}
                                className="bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200"
                            >
                                {p.name}
                            </Chip>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

function People({ f, members }: { f: Facility; members: Props['members'] }) {
    return (
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <h3 className="text-sm font-semibold">Who is enrolled</h3>
            <p className="mb-3 text-xs text-muted-foreground">
                Everyone is enrolled by default, including new joiners. Untick
                someone to opt them out of {f.name}.
            </p>
            <ul className="grid gap-1 sm:grid-cols-2">
                {members.map((m) => (
                    <li key={m.id}>
                        <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-muted">
                            <input
                                type="checkbox"
                                className="size-4 accent-indigo-600"
                                checked={m.enrolled}
                                onChange={(e) =>
                                    router.put(
                                        `/admin/facilities/${f.id}/members/${m.id}`,
                                        { enrolled: e.target.checked },
                                        { preserveScroll: true },
                                    )
                                }
                            />
                            <span className="font-medium">{m.name}</span>
                            <span className="text-xs text-muted-foreground">
                                {m.designation}
                            </span>
                        </label>
                    </li>
                ))}
            </ul>
        </div>
    );
}

type FormState = {
    name: string;
    description: string;
    kind: string;
    group_size: string;
    unit_cost: string;
    leave_reduces: boolean;
    color: string;
    is_active: boolean;
};

function SettingsForm({ f }: { f?: Facility }) {
    const form = useForm<FormState>({
        name: f?.name ?? '',
        description: f?.description ?? '',
        kind: f?.kind ?? 'daily',
        group_size: String(f?.group_size ?? 1),
        unit_cost: f?.unit_cost == null ? '' : String(f.unit_cost),
        leave_reduces: f?.leave_reduces ?? true,
        color: f?.color ?? 'indigo',
        is_active: f?.is_active ?? true,
    });
    const set = (k: keyof FormState, v: string | boolean) =>
        form.setData(k as never, v as never);
    const text = (k: keyof FormState) => ({
        name: k,
        value: String(form.data[k]),
        onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
            set(k, e.target.value),
        error: form.errors[k],
    });
    const daily = form.data.kind === 'daily';
    const n = Number(form.data.group_size) || 1;

    return (
        <form
            className="grid gap-4 rounded-2xl border bg-card p-5 shadow-sm"
            onSubmit={(e) => {
                e.preventDefault();
                if (f) {
                    form.patch(`/admin/facilities/${f.id}`, {
                        preserveScroll: true,
                    });
                } else {
                    form.post('/admin/facilities');
                }
            }}
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <Field
                    label="Facility name"
                    required
                    placeholder="e.g. Office Lunch, Claude Subscription"
                    {...text('name')}
                />
                <Field
                    label="Description (optional)"
                    {...text('description')}
                />
                <NativeSelect
                    label="How is it counted?"
                    name="kind"
                    value={form.data.kind}
                    onChange={(e) => set('kind', e.target.value)}
                    error={form.errors.kind}
                >
                    <option value="daily">
                        Daily · every working day (lunch, snacks…)
                    </option>
                    <option value="monthly">
                        Monthly · once a month (subscription, allowance…)
                    </option>
                </NativeSelect>
                <Field
                    label="Employees per unit"
                    type="number"
                    min="1"
                    required
                    {...text('group_size')}
                />
                <Field
                    label={
                        daily
                            ? 'Cost per unit per day (optional)'
                            : 'Cost per unit per month (optional)'
                    }
                    type="number"
                    step="0.01"
                    min="0"
                    {...text('unit_cost')}
                />
                <div className="grid gap-1.5">
                    <span className="text-sm font-medium">Colour</span>
                    <div className="flex gap-2">
                        {Object.keys(TONES).map((c) => (
                            <button
                                key={c}
                                type="button"
                                aria-label={c}
                                onClick={() => set('color', c)}
                                className={cn(
                                    'size-7 rounded-full',
                                    TONES[c].dot,
                                    form.data.color === c &&
                                        'ring-2 ring-foreground ring-offset-2',
                                )}
                            />
                        ))}
                    </div>
                </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-start gap-2 text-sm">
                    <input
                        type="checkbox"
                        className="mt-1 size-4 accent-indigo-600"
                        checked={form.data.leave_reduces}
                        onChange={(e) => set('leave_reduces', e.target.checked)}
                    />
                    <span>
                        People on approved leave don't count
                        <span className="block text-xs text-muted-foreground">
                            {daily
                                ? 'Lunch for someone on leave today is not ordered.'
                                : 'Only people on leave for every working day of the month are skipped.'}
                        </span>
                    </span>
                </label>
                <label className="flex items-start gap-2 text-sm">
                    <input
                        type="checkbox"
                        className="mt-1 size-4 accent-indigo-600"
                        checked={form.data.is_active}
                        onChange={(e) => set('is_active', e.target.checked)}
                    />
                    <span>
                        Active
                        <span className="block text-xs text-muted-foreground">
                            Active facilities show on employees' Job page.
                        </span>
                    </span>
                </label>
            </div>
            <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                Rule: {daily ? 'each working day' : 'each month'}, units =
                people{form.data.leave_reduces ? ' (not on leave)' : ''} ÷ {n},
                rounded up. Example with 7 people: {Math.ceil(7 / n)} unit(s).
            </p>
            <div className="flex gap-2">
                <Button type="submit" disabled={form.processing}>
                    {f ? 'Save changes' : 'Add facility'}
                </Button>
                {f && (
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                            confirm(`Delete ${f.name}?`) &&
                            router.delete(`/admin/facilities/${f.id}`)
                        }
                    >
                        Delete
                    </Button>
                )}
            </div>
        </form>
    );
}

export default function Facilities({
    facilities,
    selectedId,
    detail,
    members,
    board,
    date,
    month,
}: Props) {
    const [adding, setAdding] = useState(facilities.length === 0);
    const [view, setView] = useState<
        'overview' | 'pairs' | 'people' | 'settings'
    >('overview');
    const selected = facilities.find((f) => f.id === selectedId);
    void date;
    void month;

    return (
        <>
            <Head title="Facilities" />
            <Page>
                <PageTitle
                    title="Facilities"
                    description="Everything the office provides, counted from who is actually working. Add any facility and it gets its own tab."
                />

                <div className="flex gap-2 overflow-x-auto pb-1">
                    {facilities.map((f) => {
                        const active = !adding && f.id === selectedId;
                        return (
                            <button
                                key={f.id}
                                type="button"
                                onClick={() => {
                                    setAdding(false);
                                    setView('overview');
                                    go({ facility: f.id });
                                }}
                                className={cn(
                                    'flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition',
                                    active
                                        ? 'border-transparent bg-primary text-primary-foreground shadow'
                                        : 'bg-card hover:bg-muted',
                                    !f.is_active && 'opacity-50',
                                )}
                            >
                                <span
                                    className={cn(
                                        'size-2.5 rounded-full',
                                        tone(f.color).dot,
                                    )}
                                />
                                {f.name}
                                {f.headline !== null && (
                                    <span
                                        className={cn(
                                            'rounded-full px-2 py-0.5 text-xs tabular-nums',
                                            active
                                                ? 'bg-white/20'
                                                : 'bg-muted text-muted-foreground',
                                        )}
                                    >
                                        {f.headline}
                                        {f.kind === 'daily'
                                            ? ' today'
                                            : ' / mo'}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                    <button
                        type="button"
                        onClick={() => setAdding(true)}
                        className={cn(
                            'flex shrink-0 items-center gap-1 rounded-full border border-dashed px-4 py-2 text-sm',
                            adding
                                ? 'border-primary text-primary'
                                : 'text-muted-foreground hover:bg-muted',
                        )}
                    >
                        <Plus className="size-4" /> New facility
                    </button>
                </div>

                {adding || !selected || !detail ? (
                    <div className="max-w-3xl">
                        <SettingsForm />
                    </div>
                ) : (
                    <>
                        <div className="flex items-center gap-1 border-b text-sm">
                            {(
                                [
                                    'overview',
                                    'pairs',
                                    'people',
                                    'settings',
                                ] as const
                            )
                                .filter((v) => v !== 'pairs' || board)
                                .map((v) => (
                                    <button
                                        key={v}
                                        type="button"
                                        onClick={() => setView(v)}
                                        className={cn(
                                            '-mb-px border-b-2 px-3 py-2 capitalize',
                                            view === v
                                                ? 'border-primary font-medium'
                                                : 'border-transparent text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        {v}
                                    </button>
                                ))}
                            {selected.description && (
                                <span className="ml-auto hidden text-xs text-muted-foreground md:block">
                                    {selected.description}
                                </span>
                            )}
                        </div>
                        {view === 'overview' &&
                            (selected.kind === 'daily' ? (
                                <DailyView
                                    f={selected}
                                    data={detail as Daily}
                                />
                            ) : (
                                <MonthlyView
                                    f={selected}
                                    data={detail as Monthly}
                                />
                            ))}
                        {view === 'pairs' && board && (
                            <PairsBoard
                                key={selected.id}
                                f={selected}
                                board={board}
                            />
                        )}
                        {view === 'people' && (
                            <People f={selected} members={members} />
                        )}
                        {view === 'settings' && (
                            <div className="max-w-3xl">
                                <SettingsForm key={selected.id} f={selected} />
                            </div>
                        )}
                    </>
                )}
            </Page>
        </>
    );
}

Facilities.layout = {
    breadcrumbs: [{ title: 'Facilities', href: '/admin/facilities' }],
};
