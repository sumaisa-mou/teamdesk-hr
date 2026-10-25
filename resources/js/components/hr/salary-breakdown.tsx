import { Empty, fmtDate, money } from '@/components/hr/ui';

export type SalaryCurrent = {
    effective_from: string;
    components: Record<string, number>;
    gross: number;
    deductions: number;
    net: number;
    tax: {
        label: string;
        override: boolean;
        credit: number;
        annual_tax: number;
        taxable: number;
    } | null;
};

const EARNINGS: [string, string][] = [
    ['basic', 'Basic'],
    ['house_rent', 'House rent'],
    ['medical', 'Medical'],
    ['transport', 'Transport'],
    ['other_allowance', 'Other allowance'],
];

/** Earnings, deductions and net monthly pay, shared by the Job and Payslip pages. */
export function SalaryBreakdown({
    current,
}: {
    current: SalaryCurrent | null;
}) {
    if (!current) {
        return <Empty>HR hasn't set the salary breakdown yet.</Empty>;
    }

    const tax = current.tax;

    return (
        <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
                Monthly, set by HR · effective {fmtDate(current.effective_from)}
            </p>
            <div className="grid gap-6 md:grid-cols-3">
                <div>
                    <h3 className="mb-2 text-xs font-semibold tracking-wide text-emerald-600 uppercase dark:text-emerald-400">
                        Earnings
                    </h3>
                    <dl className="space-y-1.5 text-sm">
                        {EARNINGS.map(([k, label]) => (
                            <div key={k} className="flex justify-between">
                                <dt className="text-muted-foreground">
                                    {label}
                                </dt>
                                <dd className="tabular-nums">
                                    {money(current.components[k])}
                                </dd>
                            </div>
                        ))}
                        <div className="flex justify-between border-t pt-1.5 font-semibold">
                            <dt>Gross</dt>
                            <dd className="tabular-nums">
                                {money(current.gross)}
                            </dd>
                        </div>
                    </dl>
                </div>
                <div>
                    <h3 className="mb-2 text-xs font-semibold tracking-wide text-rose-600 uppercase dark:text-rose-400">
                        Deductions
                    </h3>
                    <dl className="space-y-1.5 text-sm">
                        <div className="flex justify-between">
                            <dt className="text-muted-foreground">
                                Income tax (TDS)
                                {tax && !tax.override ? ' · est.' : ''}
                            </dt>
                            <dd className="tabular-nums">
                                {money(current.components.tax)}
                            </dd>
                        </div>
                        <div className="flex justify-between">
                            <dt className="text-muted-foreground">
                                Other deduction
                            </dt>
                            <dd className="tabular-nums">
                                {money(current.components.other_deduction)}
                            </dd>
                        </div>
                        <div className="flex justify-between border-t pt-1.5 font-semibold">
                            <dt>Total</dt>
                            <dd className="tabular-nums">
                                {money(current.deductions)}
                            </dd>
                        </div>
                    </dl>
                    {tax && (
                        <p className="mt-2 text-xs text-muted-foreground">
                            Tax for {tax.label}: {money(tax.annual_tax)} a year
                            on {money(tax.taxable)} taxable income.
                            {tax.credit > 0 &&
                                ` You have paid ${money(tax.credit)} more than needed, so no tax is deducted until it is used up.`}
                        </p>
                    )}
                </div>
                <div className="flex flex-col items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 p-4 text-center text-white">
                    <div className="text-xs tracking-widest text-indigo-100 uppercase">
                        Net monthly pay
                    </div>
                    <div className="mt-1 text-3xl font-semibold tabular-nums">
                        {money(current.net)}
                    </div>
                    <div className="mt-1 text-xs text-indigo-100">
                        before absence adjustments
                    </div>
                </div>
            </div>
        </div>
    );
}
