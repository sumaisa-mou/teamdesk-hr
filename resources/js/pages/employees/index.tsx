import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Empty,
    Page,
    PageTitle,
    StatusBadge,
    Table,
    fmtDate,
} from '@/components/hr/ui';

type Employee = {
    id: number;
    name: string;
    email: string;
    employee_code: string | null;
    department: string | null;
    designation: string | null;
    phone: string | null;
    joining_date: string | null;
    role: string;
    is_active: boolean;
};

export default function Employees({
    employees,
    search,
}: {
    employees: Employee[];
    search: string;
}) {
    const { auth } = usePage<{ auth: { is_admin: boolean } }>().props;
    const [q, setQ] = useState(search);

    return (
        <>
            <Head title="Employees" />
            <Page>
                <PageTitle
                    title="Employees"
                    description={`${employees.length} people`}
                    action={
                        auth.is_admin && (
                            <Button asChild size="sm">
                                <Link href="/admin/employees/create">
                                    Add employee
                                </Link>
                            </Button>
                        )
                    }
                />
                <form
                    className="flex max-w-md gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        router.get(
                            '/employees',
                            { search: q },
                            { preserveState: true },
                        );
                    }}
                >
                    <Input
                        placeholder="Search name, email, ID, department…"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                    />
                    <Button type="submit" variant="outline">
                        Search
                    </Button>
                </form>
                {employees.length === 0 ? (
                    <Empty>No employees found.</Empty>
                ) : (
                    <Table
                        head={[
                            'Name',
                            'ID',
                            'Department',
                            'Designation',
                            'Phone',
                            'Joined',
                            auth.is_admin ? 'Status' : '',
                        ]}
                    >
                        {employees.map((e) => (
                            <tr key={e.id} className="hover:bg-muted/30">
                                <td className="px-3 py-2">
                                    {auth.is_admin ? (
                                        <Link
                                            href={`/admin/employees/${e.id}`}
                                            className="font-medium hover:underline"
                                        >
                                            {e.name}
                                        </Link>
                                    ) : (
                                        <span className="font-medium">
                                            {e.name}
                                        </span>
                                    )}
                                    <div className="text-xs text-muted-foreground">
                                        {e.email}
                                    </div>
                                </td>
                                <td className="px-3 py-2">
                                    {e.employee_code ?? '—'}
                                </td>
                                <td className="px-3 py-2">
                                    {e.department ?? '—'}
                                </td>
                                <td className="px-3 py-2">
                                    {e.designation ?? '—'}
                                </td>
                                <td className="px-3 py-2">{e.phone ?? '—'}</td>
                                <td className="px-3 py-2">
                                    {fmtDate(e.joining_date)}
                                </td>
                                <td className="px-3 py-2">
                                    {auth.is_admin && (
                                        <div className="flex gap-1">
                                            <StatusBadge
                                                status={
                                                    e.is_active
                                                        ? 'present'
                                                        : 'absent'
                                                }
                                            />
                                            {e.role === 'admin' && (
                                                <StatusBadge status="leave" />
                                            )}
                                        </div>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </Table>
                )}
            </Page>
        </>
    );
}

Employees.layout = {
    breadcrumbs: [{ title: 'Employees', href: '/employees' }],
};
