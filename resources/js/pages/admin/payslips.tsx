import { Head, router, useForm } from '@inertiajs/react';
import { Download } from 'lucide-react';
import {
    Field,
    MonthNav,
    NativeSelect,
    Page,
    PageTitle,
    Table,
    fmtDate,
    money,
} from '@/components/hr/ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Props = {
    month: string;
    employees: {
        id: number;
        name: string;
        employee_code: string | null;
        gross: number | null;
        payslip_id: number | null;
        imported: boolean;
        net: number | null;
        published_at: string | null;
    }[];
    challans: {
        id: number;
        employee: string;
        title: string;
        month: string | null;
        original_name: string;
    }[];
};

export default function AdminPayslips({ month, employees, challans }: Props) {
    const form = useForm<{
        user_id: string;
        month: string;
        title: string;
        file: File | null;
    }>({
        user_id: String(employees[0]?.id ?? ''),
        month,
        title: '',
        file: null,
    });
    const publish = (ids?: number[]) =>
        router.post(
            '/admin/payslips/publish',
            { month, user_ids: ids },
            { preserveScroll: true },
        );
    const unpublished = employees.filter(
        (e) => !e.payslip_id && e.gross !== null,
    ).length;

    return (
        <>
            <Head title="Payslips" />
            <Page>
                <PageTitle
                    title="Payslips & challans"
                    description="Publish each month's payslip to employees and upload their challan copies."
                    action={
                        <MonthNav
                            month={month}
                            onChange={(m) =>
                                router.get('/admin/payslips', { month: m })
                            }
                        />
                    }
                />

                <Card>
                    <CardHeader className="flex-row items-center justify-between">
                        <CardTitle>Monthly payslips</CardTitle>
                        <Button
                            size="sm"
                            disabled={unpublished === 0}
                            onClick={() =>
                                confirm(`Publish ${unpublished} payslip(s)?`) &&
                                publish()
                            }
                        >
                            Publish all ({unpublished})
                        </Button>
                    </CardHeader>
                    <CardContent>
                        <Table
                            head={[
                                'Employee',
                                'Gross (monthly)',
                                'Status',
                                'Net pay',
                                '',
                            ]}
                        >
                            {employees.map((e) => (
                                <tr key={e.id}>
                                    <td className="px-3 py-2">
                                        <span className="font-medium">
                                            {e.name}
                                        </span>{' '}
                                        <span className="text-xs text-muted-foreground">
                                            {e.employee_code}
                                        </span>
                                    </td>
                                    <td className="px-3 py-2 tabular-nums">
                                        {e.gross === null ? (
                                            <span className="text-amber-600">
                                                No salary structure
                                            </span>
                                        ) : (
                                            money(e.gross)
                                        )}
                                    </td>
                                    <td className="px-3 py-2">
                                        {e.payslip_id ? (
                                            <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800 dark:bg-green-950 dark:text-green-200">
                                                {e.imported
                                                    ? 'Entered as paid'
                                                    : 'Published'}{' '}
                                                {fmtDate(e.published_at)}
                                            </span>
                                        ) : (
                                            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                                                Not published
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-3 py-2 tabular-nums">
                                        {e.net === null ? '—' : money(e.net)}
                                    </td>
                                    <td className="px-3 py-2">
                                        <div className="flex justify-end gap-2">
                                            {e.payslip_id && (
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() =>
                                                        router.get(
                                                            `/payslip/${e.payslip_id}`,
                                                        )
                                                    }
                                                >
                                                    View
                                                </Button>
                                            )}
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                disabled={
                                                    e.gross === null ||
                                                    e.imported
                                                }
                                                title={
                                                    e.imported
                                                        ? 'Entered as already paid. Unpublish it to generate a new one.'
                                                        : undefined
                                                }
                                                onClick={() => publish([e.id])}
                                            >
                                                {e.payslip_id
                                                    ? 'Regenerate'
                                                    : 'Publish'}
                                            </Button>
                                            {e.payslip_id && (
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() =>
                                                        confirm(
                                                            'Unpublish this payslip?',
                                                        ) &&
                                                        router.delete(
                                                            `/admin/payslips/${e.payslip_id}`,
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        )
                                                    }
                                                >
                                                    Unpublish
                                                </Button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </Table>
                        <p className="mt-2 text-xs text-muted-foreground">
                            A published payslip is a snapshot of salary and
                            attendance at that moment. Use Regenerate after
                            fixing attendance or salary.
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Upload challan copy</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <form
                            className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5"
                            onSubmit={(e) => {
                                e.preventDefault();
                                form.post('/admin/challans', {
                                    preserveScroll: true,
                                    forceFormData: true,
                                    onSuccess: () =>
                                        form.reset('title', 'file'),
                                });
                            }}
                        >
                            <NativeSelect
                                label="Employee"
                                name="user_id"
                                value={form.data.user_id}
                                onChange={(e) =>
                                    form.setData('user_id', e.target.value)
                                }
                                error={form.errors.user_id}
                            >
                                {employees.map((e) => (
                                    <option key={e.id} value={e.id}>
                                        {e.name}
                                    </option>
                                ))}
                            </NativeSelect>
                            <Field
                                label="Month"
                                name="month"
                                type="month"
                                value={form.data.month}
                                onChange={(e) =>
                                    form.setData('month', e.target.value)
                                }
                                error={form.errors.month}
                            />
                            <Field
                                label="Title"
                                name="title"
                                required
                                placeholder="e.g. Tax challan"
                                value={form.data.title}
                                onChange={(e) =>
                                    form.setData('title', e.target.value)
                                }
                                error={form.errors.title}
                            />
                            <Field
                                label="File (PDF/JPG/PNG, max 5 MB)"
                                name="file"
                                type="file"
                                required
                                accept=".pdf,.jpg,.jpeg,.png"
                                onChange={(e) =>
                                    form.setData(
                                        'file',
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                                error={form.errors.file}
                            />
                            <Button type="submit" disabled={form.processing}>
                                Upload
                            </Button>
                        </form>

                        {challans.length > 0 && (
                            <Table
                                head={[
                                    'Employee',
                                    'Title',
                                    'Month',
                                    'File',
                                    '',
                                ]}
                            >
                                {challans.map((c) => (
                                    <tr key={c.id}>
                                        <td className="px-3 py-2 font-medium">
                                            {c.employee}
                                        </td>
                                        <td className="px-3 py-2">{c.title}</td>
                                        <td className="px-3 py-2 text-muted-foreground">
                                            {c.month ?? '—'}
                                        </td>
                                        <td className="px-3 py-2 text-muted-foreground">
                                            {c.original_name}
                                        </td>
                                        <td className="px-3 py-2">
                                            <div className="flex justify-end gap-2">
                                                <Button
                                                    asChild
                                                    size="sm"
                                                    variant="ghost"
                                                >
                                                    <a
                                                        href={`/challans/${c.id}`}
                                                    >
                                                        <Download />
                                                    </a>
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() =>
                                                        confirm(
                                                            'Delete this challan copy?',
                                                        ) &&
                                                        router.delete(
                                                            `/admin/challans/${c.id}`,
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        )
                                                    }
                                                >
                                                    Delete
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </Table>
                        )}
                    </CardContent>
                </Card>
            </Page>
        </>
    );
}

AdminPayslips.layout = {
    breadcrumbs: [{ title: 'Payslips', href: '/admin/payslips' }],
};
