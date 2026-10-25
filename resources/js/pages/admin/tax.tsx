import { Head, Link, router, useForm } from '@inertiajs/react';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
    Field,
    NativeSelect,
    Page,
    PageTitle,
    money,
} from '@/components/hr/ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type Slab = { width: number | null; rate: number };
type RuleSet = {
    id: number;
    key: 'male' | 'female';
    fiscal_year: number;
    exempt_rate: number;
    exempt_cap: number;
    rebate_income_rate: number;
    rebate_investment_rate: number;
    rebate_cap: number;
    min_tax: number;
    min_tax_threshold: number;
    slabs: Slab[];
};
type Result = {
    total: number;
    exempt: number;
    taxable: number;
    slabs: { income: number; rate: number; tax: number }[];
    tax_before_rebate: number;
    rebate: {
        by_income: number;
        by_investment: number;
        cap: number;
        assumed: boolean;
        amount: number;
    };
    savings_certificate: number;
    net_payable: number;
    min_tax_applied: boolean;
    advance: number;
    after_advance: number;
    monthly_even: number;
    investment_required: number | null;
};

const pct = (v: number) => String(Math.round(v * 10000) / 100); // 0.15 -> "15", 1/3 -> "33.33"

/** Form state keeps rates as percentages, as people write them. */
function toForm(r: RuleSet) {
    return {
        exempt_rate: pct(r.exempt_rate),
        exempt_cap: String(r.exempt_cap),
        rebate_income_rate: pct(r.rebate_income_rate),
        rebate_investment_rate: pct(r.rebate_investment_rate),
        rebate_cap: String(r.rebate_cap),
        min_tax: String(r.min_tax),
        min_tax_threshold: String(r.min_tax_threshold),
        slabs: r.slabs.map((s) => ({
            width: s.width === null ? '' : String(s.width),
            rate: String(s.rate),
        })),
    };
}
type FormState = ReturnType<typeof toForm>;

function payload(f: FormState) {
    return {
        exempt_rate: Number(f.exempt_rate) / 100,
        exempt_cap: Number(f.exempt_cap),
        rebate_income_rate: Number(f.rebate_income_rate) / 100,
        rebate_investment_rate: Number(f.rebate_investment_rate) / 100,
        rebate_cap: Number(f.rebate_cap),
        min_tax: Number(f.min_tax),
        min_tax_threshold: Number(f.min_tax_threshold),
        slabs: f.slabs.map((s) => ({
            width: s.width === '' ? null : Number(s.width),
            rate: Number(s.rate),
        })),
    };
}

async function callPreview(body: object): Promise<Result | null> {
    const xsrf = decodeURIComponent(
        document.cookie
            .split('; ')
            .find((c) => c.startsWith('XSRF-TOKEN='))
            ?.split('=')[1] ?? '',
    );
    const res = await fetch('/admin/tax/preview', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-XSRF-TOKEN': xsrf,
        },
        body: JSON.stringify(body),
    });
    return res.ok ? res.json() : null;
}

function Calculator({ form }: { form: FormState }) {
    const [inputs, setInputs] = useState({
        total: '10000000',
        investment: '',
        basis: 'assumed',
        ait: '',
        advance: '',
    });
    const [result, setResult] = useState<Result | null>(null);
    const key = JSON.stringify([form, inputs]);

    useEffect(() => {
        const t = setTimeout(async () => {
            setResult(
                await callPreview({
                    ...payload(form),
                    total: Number(inputs.total || 0),
                    investment: Number(inputs.investment || 0),
                    basis: inputs.basis,
                    savings_certificate: Number(inputs.ait || 0),
                    advance: Number(inputs.advance || 0),
                }),
            );
        }, 250);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    const set =
        (k: keyof typeof inputs) =>
        (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
            setInputs((s) => ({ ...s, [k]: e.target.value }));
    const R = ({
        label,
        value,
        strong,
    }: {
        label: string;
        value: React.ReactNode;
        strong?: boolean;
    }) => (
        <div
            className={cn(
                'flex justify-between gap-3',
                strong && 'border-t pt-1.5 font-semibold',
            )}
        >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">{value}</dd>
        </div>
    );

    return (
        <div className="space-y-4 rounded-2xl border bg-muted/30 p-5">
            <div>
                <h3 className="font-semibold">Tax calculator</h3>
                <p className="text-xs text-muted-foreground">
                    Try any salary against the rules above, even before saving
                    them. Same engine that runs payslips.
                </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
                <Field
                    label="Total yearly salary & bonus"
                    name="calc_total"
                    type="number"
                    min="0"
                    value={inputs.total}
                    onChange={set('total')}
                />
                <Field
                    label="Actual investment"
                    name="calc_inv"
                    type="number"
                    min="0"
                    value={inputs.investment}
                    onChange={set('investment')}
                />
                <NativeSelect
                    label="Rebate without proof"
                    name="calc_basis"
                    value={inputs.basis}
                    onChange={set('basis')}
                >
                    <option value="assumed">Assume full rebate</option>
                    <option value="documented">No rebate</option>
                </NativeSelect>
                <Field
                    label="Savings certificate (AIT)"
                    name="calc_ait"
                    type="number"
                    min="0"
                    value={inputs.ait}
                    onChange={set('ait')}
                />
                <Field
                    label="Advance tax paid"
                    name="calc_adv"
                    type="number"
                    min="0"
                    value={inputs.advance}
                    onChange={set('advance')}
                />
            </div>

            {result && (
                <div className="grid gap-4 lg:grid-cols-2">
                    <div className="space-y-3 text-sm">
                        <dl className="space-y-1.5">
                            <R
                                label="Total yearly salary & bonus"
                                value={money(result.total)}
                            />
                            <R
                                label="Exempted amount"
                                value={`− ${money(result.exempt)}`}
                            />
                            <R
                                label="A. Total taxable income"
                                value={money(result.taxable)}
                                strong
                            />
                        </dl>
                        <div>
                            <div className="mb-1 text-xs font-semibold text-muted-foreground uppercase">
                                B. Calculation of tax
                            </div>
                            <table className="w-full text-sm">
                                <tbody>
                                    {result.slabs.map((s, i) => (
                                        <tr
                                            key={i}
                                            className={cn(
                                                s.income === 0 &&
                                                    'text-muted-foreground/60',
                                            )}
                                        >
                                            <td className="py-0.5">
                                                {i === 0
                                                    ? 'First slab'
                                                    : i ===
                                                        result.slabs.length - 1
                                                      ? 'Rest income'
                                                      : 'Next slab'}
                                            </td>
                                            <td className="text-right tabular-nums">
                                                {money(s.income)}
                                            </td>
                                            <td className="w-14 text-right">
                                                {s.rate}%
                                            </td>
                                            <td className="w-28 text-right tabular-nums">
                                                {money(s.tax)}
                                            </td>
                                        </tr>
                                    ))}
                                    <tr className="border-t font-semibold">
                                        <td colSpan={3} className="pt-1">
                                            Total
                                        </td>
                                        <td className="pt-1 text-right tabular-nums">
                                            {money(result.tax_before_rebate)}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                    <div className="space-y-3 text-sm">
                        <div>
                            <div className="mb-1 text-xs font-semibold text-muted-foreground uppercase">
                                C. Tax rebate (lowest of)
                            </div>
                            <dl className="space-y-1">
                                <R
                                    label="i. % of taxable income"
                                    value={money(result.rebate.by_income)}
                                />
                                <R
                                    label="ii. % of actual investment"
                                    value={
                                        result.rebate.assumed
                                            ? '— (assumed)'
                                            : money(result.rebate.by_investment)
                                    }
                                />
                                <R
                                    label="iii. Maximum"
                                    value={money(result.rebate.cap)}
                                />
                                <R
                                    label="Tax rebate"
                                    value={money(result.rebate.amount)}
                                    strong
                                />
                                {result.savings_certificate > 0 && (
                                    <R
                                        label="Add. Savings certificate (AIT)"
                                        value={money(
                                            result.savings_certificate,
                                        )}
                                    />
                                )}
                            </dl>
                        </div>
                        <dl className="space-y-1.5">
                            <R
                                label={`D. Net tax payable (B − C)${result.min_tax_applied ? ' · minimum tax' : ''}`}
                                value={money(result.net_payable)}
                                strong
                            />
                            <R
                                label="E. Advance tax paid"
                                value={money(result.advance)}
                            />
                        </dl>
                        <div className="rounded-xl bg-emerald-100 px-4 py-3 text-center dark:bg-emerald-950">
                            <div className="text-xs tracking-widest text-emerald-800 uppercase dark:text-emerald-300">
                                Monthly TDS amount will be
                            </div>
                            <div className="text-2xl font-semibold text-emerald-900 tabular-nums dark:text-emerald-100">
                                {money(result.monthly_even)}
                            </div>
                        </div>
                        {result.investment_required !== null && (
                            <p className="text-xs text-muted-foreground">
                                Investment required for the full rebate:{' '}
                                {money(result.investment_required)}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

function RuleForm({ rule }: { rule: RuleSet }) {
    const form = useForm<FormState>(toForm(rule));
    const set =
        (k: Exclude<keyof FormState, 'slabs'>) =>
        (e: React.ChangeEvent<HTMLInputElement>) =>
            form.setData(k, e.target.value);
    const num = (k: Exclude<keyof FormState, 'slabs'>) => ({
        name: k,
        value: form.data[k],
        onChange: set(k),
        error: form.errors[k],
    });
    const setSlab = (i: number, k: 'width' | 'rate', v: string) =>
        form.setData(
            'slabs',
            form.data.slabs.map((s, j) => (j === i ? { ...s, [k]: v } : s)),
        );
    const last = form.data.slabs.length - 1;
    const slabError = (form.errors as Record<string, string>).slabs;

    return (
        <div className="space-y-5">
            <form
                className="space-y-5 rounded-2xl border bg-card p-5 shadow-sm"
                onSubmit={(e) => {
                    e.preventDefault();
                    router.put(`/admin/tax/${rule.id}`, payload(form.data), {
                        preserveScroll: true,
                        onError: (errs) => form.setError(errs as never),
                    });
                }}
            >
                <div className="grid gap-4 sm:grid-cols-3">
                    <Field
                        label="Exempt: share of income (%)"
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        {...num('exempt_rate')}
                    />
                    <Field
                        label="Exempt: maximum amount"
                        type="number"
                        min="0"
                        {...num('exempt_cap')}
                    />
                    <Field
                        label="Minimum yearly tax"
                        type="number"
                        min="0"
                        {...num('min_tax')}
                    />
                    <Field
                        label="Minimum tax applies above taxable income"
                        type="number"
                        min="0"
                        {...num('min_tax_threshold')}
                    />
                    <Field
                        label="Rebate (i): % of taxable income"
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        {...num('rebate_income_rate')}
                    />
                    <Field
                        label="Rebate (ii): % of actual investment"
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        {...num('rebate_investment_rate')}
                    />
                    <Field
                        label="Rebate (iii): maximum rebate"
                        type="number"
                        min="0"
                        {...num('rebate_cap')}
                    />
                </div>

                <div>
                    <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-sm font-semibold">Tax slabs</h3>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                                form.setData('slabs', [
                                    ...form.data.slabs.slice(0, last),
                                    { width: '100000', rate: '0' },
                                    form.data.slabs[last],
                                ])
                            }
                        >
                            <Plus /> Add band
                        </Button>
                    </div>
                    <div className="space-y-2">
                        {form.data.slabs.map((s, i) => (
                            <div
                                key={i}
                                className="grid grid-cols-[1fr_8rem_2.5rem] items-end gap-2"
                            >
                                {i === last ? (
                                    <div className="grid gap-1.5">
                                        <span className="text-xs text-muted-foreground">
                                            {i === 0
                                                ? 'Income'
                                                : 'Rest of the income'}
                                        </span>
                                        <div className="flex h-9 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground">
                                            Everything above the bands before
                                        </div>
                                    </div>
                                ) : (
                                    <Field
                                        label={
                                            i === 0
                                                ? 'First slab (tax-free) income'
                                                : `Next band ${i} income`
                                        }
                                        type="number"
                                        min="1"
                                        name={`w${i}`}
                                        value={s.width}
                                        onChange={(e) =>
                                            setSlab(i, 'width', e.target.value)
                                        }
                                    />
                                )}
                                <Field
                                    label="Rate %"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    max="100"
                                    name={`r${i}`}
                                    value={s.rate}
                                    onChange={(e) =>
                                        setSlab(i, 'rate', e.target.value)
                                    }
                                />
                                {i !== 0 && i !== last ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label="Remove band"
                                        onClick={() =>
                                            form.setData(
                                                'slabs',
                                                form.data.slabs.filter(
                                                    (_, j) => j !== i,
                                                ),
                                            )
                                        }
                                    >
                                        <Trash2 />
                                    </Button>
                                ) : (
                                    <span />
                                )}
                            </div>
                        ))}
                    </div>
                    {slabError && (
                        <p className="mt-2 text-sm text-red-600 dark:text-red-400">
                            {slabError}
                        </p>
                    )}
                </div>
                <Button type="submit">Save {rule.key} rules</Button>
            </form>

            <Calculator form={form.data} />
        </div>
    );
}

export default function TaxSettings({
    fiscal_year,
    label,
    years,
    sets,
}: {
    fiscal_year: number;
    label: string;
    years: number[];
    sets: Partial<Record<'male' | 'female', RuleSet>>;
}) {
    const [tab, setTab] = useState<'male' | 'female'>('male');
    const has = Object.keys(sets).length > 0;
    const go = (fy: number) => router.get('/admin/tax', { fy });
    const copyFrom = years.filter((y) => y !== fiscal_year).at(-1);

    return (
        <>
            <Head title="Tax settings" />
            <Page className="max-w-5xl">
                <PageTitle
                    title="Tax settings"
                    description="Income tax rules for salary, one set for men and one for women, per fiscal year (July to June). Payslips use them to work out monthly tax."
                    action={
                        <div className="flex items-center gap-2">
                            <Button asChild size="sm" variant="outline">
                                <Link href="/admin/tax/employees">
                                    Employee tax
                                </Link>
                            </Button>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => go(fiscal_year - 1)}
                            >
                                ‹
                            </Button>
                            <span className="min-w-28 text-center text-sm font-medium">
                                FY {label}
                            </span>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => go(fiscal_year + 1)}
                            >
                                ›
                            </Button>
                        </div>
                    }
                />

                {!has ? (
                    <Card>
                        <CardContent className="space-y-3 text-sm">
                            <p>
                                No tax rules for {label} yet. Employees fall
                                back to the nearest year that has rules.
                            </p>
                            {copyFrom !== undefined ? (
                                <Button
                                    onClick={() =>
                                        router.post('/admin/tax/copy', {
                                            from: copyFrom,
                                            to: fiscal_year,
                                        })
                                    }
                                >
                                    Copy rules from {copyFrom}-{copyFrom + 1}
                                </Button>
                            ) : (
                                <p className="text-muted-foreground">
                                    Run the tax seeder to add the starting
                                    rules.
                                </p>
                            )}
                        </CardContent>
                    </Card>
                ) : (
                    <>
                        <div className="flex items-center gap-2 border-b text-sm">
                            {(['male', 'female'] as const).map((k) => (
                                <button
                                    key={k}
                                    type="button"
                                    disabled={!sets[k]}
                                    onClick={() => setTab(k)}
                                    className={cn(
                                        '-mb-px border-b-2 px-4 py-2 capitalize',
                                        tab === k
                                            ? 'border-primary font-medium'
                                            : 'border-transparent text-muted-foreground hover:text-foreground disabled:opacity-40',
                                    )}
                                >
                                    {k === 'male' ? 'Male' : 'Female'}
                                </button>
                            ))}
                            <Button
                                className="ml-auto"
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                    confirm(
                                        `Copy these rules to ${fiscal_year + 1}-${fiscal_year + 2}?`,
                                    ) &&
                                    router.post('/admin/tax/copy', {
                                        from: fiscal_year,
                                        to: fiscal_year + 1,
                                    })
                                }
                            >
                                Copy to next year
                            </Button>
                        </div>
                        {sets[tab] && (
                            <RuleForm
                                key={`${fiscal_year}-${tab}-${sets[tab]!.id}-${JSON.stringify(sets[tab])}`}
                                rule={sets[tab]!}
                            />
                        )}
                        <p className="text-xs text-muted-foreground">
                            Employees whose gender is Female use the Female
                            rules; everyone else uses Male. Changing rules
                            changes tax for months that are not yet published;
                            published payslips never change.
                        </p>
                    </>
                )}
            </Page>
        </>
    );
}

TaxSettings.layout = {
    breadcrumbs: [{ title: 'Tax settings', href: '/admin/tax' }],
};
