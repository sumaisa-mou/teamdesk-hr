import { Head, router, useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { Field, Page, PageTitle, fmtDate } from '@/components/hr/ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';

export default function Announcements({
    announcements,
}: {
    announcements: {
        id: number;
        title: string;
        body: string;
        created_at: string;
    }[];
}) {
    const form = useForm({ title: '', body: '' });

    return (
        <>
            <Head title="Announcements" />
            <Page className="max-w-3xl">
                <PageTitle
                    title="Announcements"
                    description="Shown on every employee's dashboard."
                />
                <Card>
                    <CardContent>
                        <form
                            className="grid gap-3"
                            onSubmit={(e) => {
                                e.preventDefault();
                                form.post('/admin/announcements', {
                                    preserveScroll: true,
                                    onSuccess: () => form.reset(),
                                });
                            }}
                        >
                            <Field
                                label="Title"
                                name="title"
                                required
                                value={form.data.title}
                                onChange={(e) =>
                                    form.setData('title', e.target.value)
                                }
                                error={form.errors.title}
                            />
                            <div className="grid gap-1.5">
                                <Label htmlFor="body">Message</Label>
                                <textarea
                                    id="body"
                                    rows={3}
                                    required
                                    value={form.data.body}
                                    onChange={(e) =>
                                        form.setData('body', e.target.value)
                                    }
                                    className="rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                />
                                <InputError message={form.errors.body} />
                            </div>
                            <div>
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                >
                                    Publish
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
                <ul className="space-y-3">
                    {announcements.map((a) => (
                        <li
                            key={a.id}
                            className="flex items-start justify-between gap-3 rounded-lg border p-3"
                        >
                            <div>
                                <div className="font-medium">
                                    {a.title}{' '}
                                    <span className="text-xs font-normal text-muted-foreground">
                                        {fmtDate(a.created_at)}
                                    </span>
                                </div>
                                <p className="text-sm whitespace-pre-line text-muted-foreground">
                                    {a.body}
                                </p>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                    confirm('Delete this announcement?') &&
                                    router.delete(
                                        `/admin/announcements/${a.id}`,
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                Delete
                            </Button>
                        </li>
                    ))}
                </ul>
            </Page>
        </>
    );
}

Announcements.layout = {
    breadcrumbs: [{ title: 'Announcements', href: '/admin/announcements' }],
};
