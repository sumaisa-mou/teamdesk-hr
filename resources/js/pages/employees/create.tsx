import { Head } from '@inertiajs/react';
import { EmployeeForm } from '@/components/hr/employee-form';
import { Card, CardContent } from '@/components/ui/card';
import { Page, PageTitle } from '@/components/hr/ui';

export default function CreateEmployee() {
    return (
        <>
            <Head title="Add employee" />
            <Page className="max-w-3xl">
                <PageTitle title="Add employee" />
                <Card>
                    <CardContent>
                        <EmployeeForm action="/admin/employees" method="post" />
                    </CardContent>
                </Card>
            </Page>
        </>
    );
}

CreateEmployee.layout = {
    breadcrumbs: [
        { title: 'Employees', href: '/employees' },
        { title: 'Add', href: '/admin/employees/create' },
    ],
};
