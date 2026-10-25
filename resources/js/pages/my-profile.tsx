import { Head, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Page, PageTitle, fmtDate } from '@/components/hr/ui';

type Profile = {
    name: string;
    email: string;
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
};

const Row = ({ label, value }: { label: string; value: string | null }) => (
    <div className="flex justify-between gap-4 text-sm">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="text-right">{value || '—'}</dd>
    </div>
);

export default function MyProfile({ profile }: { profile: Profile }) {
    const form = useForm({
        phone: profile.phone ?? '',
        address: profile.address ?? '',
        emergency_contact_name: profile.emergency_contact_name ?? '',
        emergency_contact_phone: profile.emergency_contact_phone ?? '',
    });

    return (
        <>
            <Head title="Profile" />
            <Page>
                <PageTitle
                    title="Profile"
                    description="Your personal information. Contact HR to change anything marked read-only."
                />
                <div className="grid gap-4 md:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Personal information</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <dl className="space-y-2">
                                <Row label="Name" value={profile.name} />
                                <Row label="Email" value={profile.email} />
                                <Row
                                    label="Employee ID"
                                    value={profile.employee_code}
                                />
                                <Row
                                    label="Department"
                                    value={profile.department}
                                />
                                <Row
                                    label="Designation"
                                    value={profile.designation}
                                />
                                <Row label="Gender" value={profile.gender} />
                                <Row
                                    label="Date of birth"
                                    value={
                                        profile.date_of_birth
                                            ? fmtDate(profile.date_of_birth)
                                            : null
                                    }
                                />
                                <Row
                                    label="Joining date"
                                    value={
                                        profile.joining_date
                                            ? fmtDate(profile.joining_date)
                                            : null
                                    }
                                />
                            </dl>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>Contact details</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form
                                className="grid gap-3"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    form.patch('/my-profile', {
                                        preserveScroll: true,
                                    });
                                }}
                            >
                                <Field
                                    label="Phone"
                                    name="phone"
                                    value={form.data.phone}
                                    onChange={(e) =>
                                        form.setData('phone', e.target.value)
                                    }
                                    error={form.errors.phone}
                                />
                                <Field
                                    label="Address"
                                    name="address"
                                    value={form.data.address}
                                    onChange={(e) =>
                                        form.setData('address', e.target.value)
                                    }
                                    error={form.errors.address}
                                />
                                <Field
                                    label="Emergency contact name"
                                    name="emergency_contact_name"
                                    value={form.data.emergency_contact_name}
                                    onChange={(e) =>
                                        form.setData(
                                            'emergency_contact_name',
                                            e.target.value,
                                        )
                                    }
                                    error={form.errors.emergency_contact_name}
                                />
                                <Field
                                    label="Emergency contact phone"
                                    name="emergency_contact_phone"
                                    value={form.data.emergency_contact_phone}
                                    onChange={(e) =>
                                        form.setData(
                                            'emergency_contact_phone',
                                            e.target.value,
                                        )
                                    }
                                    error={form.errors.emergency_contact_phone}
                                />
                                <div>
                                    <Button
                                        type="submit"
                                        disabled={form.processing}
                                    >
                                        Save
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                </div>
            </Page>
        </>
    );
}

MyProfile.layout = { breadcrumbs: [{ title: 'Profile', href: '/my-profile' }] };
