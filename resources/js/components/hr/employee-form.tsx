import { useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import InputError from '@/components/input-error';
import { Field, NativeSelect } from '@/components/hr/ui';

export type EmployeeData = {
    name: string;
    email: string;
    role: string;
    employee_code: string | null;
    department: string | null;
    designation: string | null;
    phone: string | null;
    gender: string | null;
    date_of_birth: string | null;
    address: string | null;
    emergency_contact_name: string | null;
    emergency_contact_phone: string | null;
    joining_date: string | null;
    shift_start: string;
    shift_end: string;
    is_active: boolean;
};

const blank: Record<string, string | boolean> = {
    name: '',
    email: '',
    role: 'employee',
    employee_code: '',
    department: '',
    designation: '',
    phone: '',
    gender: '',
    date_of_birth: '',
    address: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    joining_date: '',
    shift_start: '09:00',
    shift_end: '18:00',
    is_active: true,
    effective_from: '',
    basic: '',
    house_rent: '',
    medical: '',
    transport: '',
    other_allowance: '',
    other_deduction: '',
};

export function EmployeeForm({
    employee,
    action,
    method,
}: {
    employee?: EmployeeData;
    action: string;
    method: 'post' | 'patch';
}) {
    const initial: Record<string, string | boolean> = { ...blank };
    if (employee) {
        for (const [k, v] of Object.entries(employee)) {
            if (typeof v === 'boolean') initial[k] = v;
            else if (k.startsWith('shift_')) initial[k] = (v ?? '').slice(0, 5);
            else if (k.endsWith('_date') || k === 'date_of_birth')
                initial[k] = (v ?? '').slice(0, 10);
            else initial[k] = v ?? '';
        }
    }
    const form = useForm<Record<string, string | boolean>>({
        ...initial,
        password: '',
    });
    const set =
        (k: string) =>
        (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
            form.setData(k, e.target.value);
    const f = (k: string) => ({
        name: k,
        value: String(form.data[k] ?? ''),
        onChange: set(k),
        error: form.errors[k],
    });

    return (
        <form
            className="grid gap-4"
            onSubmit={(e) => {
                e.preventDefault();
                form[method](action, { preserveScroll: true });
            }}
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" required {...f('name')} />
                <Field label="Email" type="email" required {...f('email')} />
                <Field
                    label={
                        employee
                            ? 'New password (leave blank to keep)'
                            : 'Initial password'
                    }
                    type="password"
                    required={!employee}
                    autoComplete="new-password"
                    {...f('password')}
                />
                <Field label="Employee ID" {...f('employee_code')} />
                <Field label="Department" {...f('department')} />
                <Field label="Designation" {...f('designation')} />
                <Field label="Phone" {...f('phone')} />
                <NativeSelect label="Gender" {...f('gender')}>
                    <option value="">—</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                </NativeSelect>
                <Field
                    label="Date of birth"
                    type="date"
                    {...f('date_of_birth')}
                />
                <Field
                    label="Joining date"
                    type="date"
                    {...f('joining_date')}
                />
                <Field
                    label="Shift start"
                    type="time"
                    required
                    {...f('shift_start')}
                />
                <Field
                    label="Shift end"
                    type="time"
                    required
                    {...f('shift_end')}
                />
                <Field
                    label="Emergency contact name"
                    {...f('emergency_contact_name')}
                />
                <Field
                    label="Emergency contact phone"
                    {...f('emergency_contact_phone')}
                />
                <NativeSelect label="Role" {...f('role')}>
                    <option value="employee">Employee</option>
                    <option value="admin">Admin</option>
                </NativeSelect>
                <NativeSelect
                    label="Status"
                    name="is_active"
                    value={form.data.is_active ? '1' : '0'}
                    onChange={(e) =>
                        form.setData('is_active', e.target.value === '1')
                    }
                    error={form.errors.is_active}
                >
                    <option value="1">Active</option>
                    <option value="0">Inactive</option>
                </NativeSelect>
            </div>
            {!employee && (
                <fieldset className="rounded-xl border p-4">
                    <legend className="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Salary breakdown (monthly)
                    </legend>
                    <p className="mb-3 text-xs text-muted-foreground">
                        Shown to the employee on their Job and Payslip pages.
                        Income tax is worked out automatically from the tax
                        rules, so it isn't entered here. You can also leave this
                        empty and add the salary later.
                    </p>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Field
                            label="Effective from"
                            type="date"
                            {...f('effective_from')}
                        />
                        <Field
                            label="Basic"
                            type="number"
                            step="0.01"
                            min="0"
                            {...f('basic')}
                        />
                        <Field
                            label="House rent"
                            type="number"
                            step="0.01"
                            min="0"
                            {...f('house_rent')}
                        />
                        <Field
                            label="Medical"
                            type="number"
                            step="0.01"
                            min="0"
                            {...f('medical')}
                        />
                        <Field
                            label="Transport"
                            type="number"
                            step="0.01"
                            min="0"
                            {...f('transport')}
                        />
                        <Field
                            label="Other allowance"
                            type="number"
                            step="0.01"
                            min="0"
                            {...f('other_allowance')}
                        />
                        <Field
                            label="Other deduction"
                            type="number"
                            step="0.01"
                            min="0"
                            {...f('other_deduction')}
                        />
                        <div className="grid content-end gap-1.5 text-sm">
                            <span className="text-xs text-muted-foreground">
                                Gross salary
                            </span>
                            <span className="text-lg font-semibold tabular-nums">
                                {[
                                    'basic',
                                    'house_rent',
                                    'medical',
                                    'transport',
                                    'other_allowance',
                                ]
                                    .reduce(
                                        (t, k) => t + Number(form.data[k] || 0),
                                        0,
                                    )
                                    .toLocaleString(undefined, {
                                        minimumFractionDigits: 2,
                                    })}
                            </span>
                        </div>
                    </div>
                </fieldset>
            )}
            <div className="grid gap-1.5">
                <Label htmlFor="address">Address</Label>
                <textarea
                    id="address"
                    rows={2}
                    value={String(form.data.address ?? '')}
                    onChange={(e) => form.setData('address', e.target.value)}
                    className="rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                />
                <InputError message={form.errors.address} />
            </div>
            <div>
                <Button type="submit" disabled={form.processing}>
                    {employee ? 'Save changes' : 'Create employee'}
                </Button>
            </div>
        </form>
    );
}
