import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export function Page({
    children,
    className,
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('flex flex-1 flex-col gap-4 p-4', className)}>
            {children}
        </div>
    );
}

export function PageTitle({
    title,
    description,
    action,
}: {
    title: string;
    description?: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
                <h1 className="text-xl font-semibold">{title}</h1>
                {description && (
                    <p className="text-sm text-muted-foreground">
                        {description}
                    </p>
                )}
            </div>
            {action}
        </div>
    );
}

export function Field({
    label,
    error,
    className,
    ...props
}: { label: string; error?: string } & React.ComponentProps<'input'>) {
    return (
        <div className={cn('grid gap-1.5', className)}>
            <Label htmlFor={props.name}>{label}</Label>
            <Input id={props.name} {...props} />
            <InputError message={error} />
        </div>
    );
}

export function NativeSelect({
    label,
    error,
    className,
    children,
    ...props
}: { label: string; error?: string } & React.ComponentProps<'select'>) {
    return (
        <div className={cn('grid gap-1.5', className)}>
            <Label htmlFor={props.name}>{label}</Label>
            <select
                id={props.name}
                {...props}
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
                {children}
            </select>
            <InputError message={error} />
        </div>
    );
}

const STATUS_STYLES: Record<string, string> = {
    approved:
        'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200',
    present:
        'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200',
    pending:
        'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
    rejected: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
    absent: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
    late: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
    leave: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
    holiday:
        'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-200',
    weekend: 'bg-muted text-muted-foreground',
    upcoming: 'bg-muted text-muted-foreground',
    not_joined: 'bg-muted text-muted-foreground',
    manual: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
    device: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200',
};

export function StatusBadge({ status }: { status: string }) {
    return (
        <span
            className={cn(
                'inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize',
                STATUS_STYLES[status] ?? 'bg-muted text-muted-foreground',
            )}
        >
            {status.replace('_', ' ')}
        </span>
    );
}

export function money(value: number | string | null | undefined): string {
    return Number(value ?? 0).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

export function fmtDate(value: string | null | undefined): string {
    if (!value) return '—';
    return new Date(value.slice(0, 10) + 'T00:00:00').toLocaleDateString(
        undefined,
        {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        },
    );
}

export function Table({
    head,
    children,
}: {
    head: string[];
    children: ReactNode;
}) {
    return (
        <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs text-muted-foreground uppercase">
                    <tr>
                        {head.map((h) => (
                            <th key={h} className="px-3 py-2 font-medium">
                                {h}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y">{children}</tbody>
            </table>
        </div>
    );
}

export function Empty({ children }: { children: ReactNode }) {
    return (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            {children}
        </p>
    );
}

export function MonthNav({
    month,
    onChange,
}: {
    month: string;
    onChange: (m: string) => void;
}) {
    const shift = (delta: number) => {
        const [y, m] = month.split('-').map(Number);
        const d = new Date(y, m - 1 + delta, 1);
        onChange(
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        );
    };
    const [y, m] = month.split('-').map(Number);
    const label = new Date(y, m - 1, 1).toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
    });

    return (
        <div className="flex items-center gap-2 text-sm">
            <button
                type="button"
                onClick={() => shift(-1)}
                className="rounded border px-2 py-1 hover:bg-muted"
                aria-label="Previous month"
            >
                ‹
            </button>
            <span className="min-w-36 text-center font-medium">{label}</span>
            <button
                type="button"
                onClick={() => shift(1)}
                className="rounded border px-2 py-1 hover:bg-muted"
                aria-label="Next month"
            >
                ›
            </button>
        </div>
    );
}
