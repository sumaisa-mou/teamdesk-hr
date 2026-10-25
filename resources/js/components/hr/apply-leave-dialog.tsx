import { useForm } from '@inertiajs/react';
import { CalendarPlus } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Field, NativeSelect } from '@/components/hr/ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

export type LeaveTypeOption = {
    id: number;
    name: string;
    total: number | null;
    full_total: number | null;
    prorated: boolean;
    prorate_note: string | null;
    left: number | null;
    medical_after_days: number | null;
    requires_clearance: boolean;
    rules: string[];
};

export function ApplyLeaveDialog({
    leaveTypes,
    label = 'Leave',
}: {
    leaveTypes: LeaveTypeOption[];
    label?: string;
}) {
    const [open, setOpen] = useState(false);
    const form = useForm<{
        leave_type_id: string;
        start_date: string;
        end_date: string;
        reason: string;
        lead_cleared: boolean;
        document: File | null;
        redirect: string;
    }>({
        leave_type_id: String(leaveTypes[0]?.id ?? ''),
        start_date: '',
        end_date: '',
        reason: '',
        lead_cleared: false,
        document: null,
        redirect: 'back',
    });
    const selected = leaveTypes.find(
        (t) => String(t.id) === form.data.leave_type_id,
    );

    return (
        <>
            <Button size="sm" onClick={() => setOpen(true)}>
                <CalendarPlus /> {label}
            </Button>
            <Dialog
                open={open}
                onOpenChange={(o) => {
                    setOpen(o);
                    if (!o) form.clearErrors();
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Apply for leave</DialogTitle>
                        <DialogDescription>
                            Weekends and public holidays are not counted.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        className="grid gap-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post('/leaves', {
                                preserveScroll: true,
                                forceFormData: true,
                                onSuccess: () => {
                                    form.reset(
                                        'start_date',
                                        'end_date',
                                        'reason',
                                        'lead_cleared',
                                        'document',
                                    );
                                    setOpen(false);
                                },
                            });
                        }}
                    >
                        <NativeSelect
                            label="Leave type"
                            name="leave_type_id"
                            value={form.data.leave_type_id}
                            onChange={(e) =>
                                form.setData('leave_type_id', e.target.value)
                            }
                            error={form.errors.leave_type_id}
                        >
                            {leaveTypes.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name}
                                </option>
                            ))}
                        </NativeSelect>
                        {selected && (
                            <div className="-mt-2 space-y-1 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                                <div className="font-medium text-foreground">
                                    {selected.left === null
                                        ? 'No fixed yearly total'
                                        : `${selected.left} of ${selected.total} days left this year`}
                                    {selected.prorated &&
                                        selected.prorate_note && (
                                            <span className="ml-1 font-normal text-indigo-600 dark:text-indigo-400">
                                                · pro-rated from your joining
                                                date
                                            </span>
                                        )}
                                </div>
                                <ul className="list-inside list-disc">
                                    {selected.rules
                                        .slice(selected.total === null ? 1 : 2)
                                        .map((r) => (
                                            <li key={r}>{r}</li>
                                        ))}
                                </ul>
                            </div>
                        )}
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field
                                label="From"
                                name="start_date"
                                type="date"
                                required
                                value={form.data.start_date}
                                onChange={(e) =>
                                    form.setData('start_date', e.target.value)
                                }
                                error={form.errors.start_date}
                            />
                            <Field
                                label="To"
                                name="end_date"
                                type="date"
                                required
                                min={form.data.start_date}
                                value={form.data.end_date}
                                onChange={(e) =>
                                    form.setData('end_date', e.target.value)
                                }
                                error={form.errors.end_date}
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="reason">Reason</Label>
                            <textarea
                                id="reason"
                                rows={3}
                                value={form.data.reason}
                                onChange={(e) =>
                                    form.setData('reason', e.target.value)
                                }
                                className="rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                            />
                            <InputError message={form.errors.reason} />
                        </div>
                        {selected?.medical_after_days && (
                            <Field
                                label={`Medical document (required for ${selected.medical_after_days}+ days)`}
                                name="document"
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png"
                                onChange={(e) =>
                                    form.setData(
                                        'document',
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                                error={form.errors.document}
                            />
                        )}
                        {selected?.requires_clearance && (
                            <div className="grid gap-1">
                                <label className="flex items-start gap-2 text-sm">
                                    <input
                                        type="checkbox"
                                        className="mt-1 size-4 accent-indigo-600"
                                        checked={form.data.lead_cleared}
                                        onChange={(e) =>
                                            form.setData(
                                                'lead_cleared',
                                                e.target.checked,
                                            )
                                        }
                                    />
                                    I have taken clearance from my Team Lead /
                                    Reporting Manager.
                                </label>
                                <InputError
                                    message={form.errors.lead_cleared}
                                />
                            </div>
                        )}
                        <div className="flex justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                Submit request
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
