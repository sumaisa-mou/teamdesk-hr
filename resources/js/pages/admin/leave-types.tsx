import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Field, NativeSelect, Page, PageTitle } from '@/components/hr/ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

type LeaveType = {
    id: number;
    name: string;
    days_per_year: number | null;
    is_paid: boolean;
    description: string | null;
    period_cap_days: number | null;
    period_cap_unit: string | null;
    cap_exception_allowed: boolean;
    medical_after_days: number | null;
    overflow_unpaid: boolean;
    requires_clearance: boolean;
    is_active: boolean;
    prorate_on_joining: boolean;
    proration_rounding: string;
    requests_count: number;
    rules: string[];
};

type FormState = {
    name: string;
    days_per_year: string;
    is_paid: boolean;
    description: string;
    period_cap_days: string;
    period_cap_unit: string;
    cap_exception_allowed: boolean;
    medical_after_days: string;
    overflow_unpaid: boolean;
    requires_clearance: boolean;
    is_active: boolean;
    prorate_on_joining: boolean;
    proration_rounding: string;
};

const blank: FormState = {
    name: '',
    days_per_year: '',
    is_paid: true,
    description: '',
    period_cap_days: '',
    period_cap_unit: '',
    cap_exception_allowed: false,
    medical_after_days: '',
    overflow_unpaid: false,
    requires_clearance: true,
    is_active: true,
    prorate_on_joining: true,
    proration_rounding: 'nearest',
};

const fromType = (t: LeaveType): FormState => ({
    name: t.name,
    days_per_year: t.days_per_year === null ? '' : String(t.days_per_year),
    is_paid: t.is_paid,
    description: t.description ?? '',
    period_cap_days:
        t.period_cap_days === null ? '' : String(t.period_cap_days),
    period_cap_unit: t.period_cap_unit ?? '',
    cap_exception_allowed: t.cap_exception_allowed,
    medical_after_days:
        t.medical_after_days === null ? '' : String(t.medical_after_days),
    overflow_unpaid: t.overflow_unpaid,
    requires_clearance: t.requires_clearance,
    is_active: t.is_active,
    prorate_on_joining: t.prorate_on_joining,
    proration_rounding: t.proration_rounding,
});

function Check({
    label,
    hint,
    checked,
    onChange,
}: {
    label: string;
    hint?: string;
    checked: boolean;
    onChange: (v: boolean) => void;
}) {
    return (
        <label className="flex items-start gap-2 text-sm">
            <input
                type="checkbox"
                className="mt-1 size-4 accent-indigo-600"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
            />
            <span>
                {label}
                {hint && (
                    <span className="block text-xs text-muted-foreground">
                        {hint}
                    </span>
                )}
            </span>
        </label>
    );
}

function TypeForm({ type, onDone }: { type?: LeaveType; onDone?: () => void }) {
    const form = useForm<FormState>(type ? fromType(type) : blank);
    const set = (k: keyof FormState, v: string | boolean) =>
        form.setData(k as never, v as never);
    const text = (k: keyof FormState) => ({
        name: k,
        value: String(form.data[k]),
        onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
            set(k, e.target.value),
        error: form.errors[k],
    });
    const capOn =
        form.data.period_cap_days !== '' || form.data.period_cap_unit !== '';

    return (
        <form
            className="grid gap-4"
            onSubmit={(e) => {
                e.preventDefault();
                const opts = {
                    preserveScroll: true,
                    onSuccess: () => {
                        if (!type) form.reset();
                        onDone?.();
                    },
                };
                if (type) {
                    form.patch(`/admin/leave-types/${type.id}`, opts);
                } else {
                    form.post('/admin/leave-types', opts);
                }
            }}
        >
            <div className="grid gap-4 sm:grid-cols-3">
                <Field
                    label="Leave type name"
                    required
                    placeholder="e.g. Casual Leave"
                    {...text('name')}
                />
                <Field
                    label="Total days per year"
                    type="number"
                    min="0"
                    placeholder="Blank = no fixed total"
                    {...text('days_per_year')}
                />
                <NativeSelect
                    label="Pay"
                    name="is_paid"
                    value={form.data.is_paid ? '1' : '0'}
                    onChange={(e) => set('is_paid', e.target.value === '1')}
                    error={form.errors.is_paid}
                >
                    <option value="1">Paid</option>
                    <option value="0">Unpaid</option>
                </NativeSelect>
            </div>
            <Field label="Description (optional)" {...text('description')} />

            <fieldset className="rounded-lg border p-3">
                <legend className="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Rules (all optional)
                </legend>
                <div className="grid gap-4 sm:grid-cols-3">
                    <Field
                        label="Max days per period"
                        type="number"
                        min="1"
                        placeholder="e.g. 4"
                        {...text('period_cap_days')}
                    />
                    <NativeSelect
                        label="Period"
                        name="period_cap_unit"
                        value={form.data.period_cap_unit}
                        onChange={(e) => set('period_cap_unit', e.target.value)}
                        error={form.errors.period_cap_unit}
                    >
                        <option value="">No cap</option>
                        <option value="month">per month</option>
                        <option value="quarter">per quarter</option>
                        <option value="half_year">per half-year</option>
                    </NativeSelect>
                    <Field
                        label="Medical document needed from (days)"
                        type="number"
                        min="1"
                        placeholder="e.g. 3"
                        {...text('medical_after_days')}
                    />
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {capOn && (
                        <Check
                            label="Admin can approve exceptions beyond the cap"
                            hint="Request is allowed but flagged for your decision."
                            checked={form.data.cap_exception_allowed}
                            onChange={(v) => set('cap_exception_allowed', v)}
                        />
                    )}
                    <Check
                        label="Days beyond the balance become unpaid"
                        hint="Instead of blocking the request, extra days are processed as unpaid."
                        checked={form.data.overflow_unpaid}
                        onChange={(v) => set('overflow_unpaid', v)}
                    />
                    <Check
                        label="Pro-rate for people who join mid-year"
                        hint="New joiners get a share of the yearly total by days left in the year. Caps shrink in the period they join."
                        checked={form.data.prorate_on_joining}
                        onChange={(v) => set('prorate_on_joining', v)}
                    />
                    {form.data.prorate_on_joining &&
                        form.data.days_per_year !== '' && (
                            <NativeSelect
                                label="Round pro-rated days"
                                name="proration_rounding"
                                value={form.data.proration_rounding}
                                onChange={(e) =>
                                    set('proration_rounding', e.target.value)
                                }
                                error={form.errors.proration_rounding}
                            >
                                <option value="nearest">
                                    To the nearest day
                                </option>
                                <option value="up">
                                    Up (in the employee's favour)
                                </option>
                                <option value="down">Down</option>
                            </NativeSelect>
                        )}
                    <Check
                        label="Team Lead clearance required first"
                        hint="Employee confirms clearance when applying."
                        checked={form.data.requires_clearance}
                        onChange={(v) => set('requires_clearance', v)}
                    />
                    <Check
                        label="Active"
                        hint="Inactive types can't be applied for."
                        checked={form.data.is_active}
                        onChange={(v) => set('is_active', v)}
                    />
                </div>
            </fieldset>

            <div className="flex gap-2">
                <Button type="submit" disabled={form.processing}>
                    {type ? 'Save changes' : 'Add leave type'}
                </Button>
                {onDone && (
                    <Button type="button" variant="outline" onClick={onDone}>
                        Cancel
                    </Button>
                )}
            </div>
        </form>
    );
}

function TypeCard({ type }: { type: LeaveType }) {
    const [editing, setEditing] = useState(false);

    return (
        <Card className={type.is_active ? '' : 'opacity-60'}>
            <CardContent className="space-y-3">
                {editing ? (
                    <TypeForm type={type} onDone={() => setEditing(false)} />
                ) : (
                    <>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                                <h3 className="font-semibold">
                                    {type.name}{' '}
                                    {!type.is_active && (
                                        <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                                            Inactive
                                        </span>
                                    )}
                                </h3>
                                {type.description && (
                                    <p className="text-sm text-muted-foreground">
                                        {type.description}
                                    </p>
                                )}
                            </div>
                            <div className="flex gap-2">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setEditing(true)}
                                >
                                    Edit
                                </Button>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                        confirm(`Delete ${type.name}?`) &&
                                        router.delete(
                                            `/admin/leave-types/${type.id}`,
                                            { preserveScroll: true },
                                        )
                                    }
                                    disabled={type.requests_count > 0}
                                    title={
                                        type.requests_count > 0
                                            ? 'Has requests: deactivate instead'
                                            : undefined
                                    }
                                >
                                    Delete
                                </Button>
                            </div>
                        </div>
                        <ul className="flex flex-wrap gap-2 text-xs">
                            {type.rules.map((r) => (
                                <li
                                    key={r}
                                    className="rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
                                >
                                    {r}
                                </li>
                            ))}
                        </ul>
                        <p className="text-xs text-muted-foreground">
                            {type.requests_count} request(s) so far
                        </p>
                    </>
                )}
            </CardContent>
        </Card>
    );
}

export default function LeaveTypes({ types }: { types: LeaveType[] }) {
    return (
        <>
            <Head title="Leave types" />
            <Page className="max-w-4xl">
                <PageTitle
                    title="Leave types & rules"
                    description="Define what leave exists and how it works. Only the name is required; add a total and rules as needed."
                />
                <div className="space-y-3">
                    {types.map((t) => (
                        <TypeCard key={t.id} type={t} />
                    ))}
                </div>
                <Card>
                    <CardContent className="space-y-3">
                        <h2 className="font-semibold">Add a leave type</h2>
                        <TypeForm />
                    </CardContent>
                </Card>
                <p className="text-xs text-muted-foreground">
                    Weekly off days and public holidays are managed separately
                    (Holidays page and <code>HR_WEEKEND_DAYS</code>) and are
                    never counted as leave days.
                </p>
            </Page>
        </>
    );
}

LeaveTypes.layout = {
    breadcrumbs: [{ title: 'Leave types', href: '/admin/leave-types' }],
};
