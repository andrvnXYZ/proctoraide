import InputError from '@/components/input-error';
import FlashMessages from '@/components/proctor/flash-messages';
import { EmptyState, Panel } from '@/components/proctor/panel';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AdminLayout from '@/layouts/admin-layout';
import { type AdminSubject } from '@/types/admin';
import { Head, router, useForm } from '@inertiajs/react';
import { BookOpen, LoaderCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { FormEventHandler, useMemo, useState } from 'react';

interface SubjectsProps {
    subjects: AdminSubject[];
    sections: string[];
}

type SubjectForm = {
    name: string;
    section: string;
};

export default function AdminSubjectsIndex({ subjects, sections }: SubjectsProps) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<AdminSubject | null>(null);
    const [deleting, setDeleting] = useState<AdminSubject | null>(null);

    const form = useForm<SubjectForm>({ name: '', section: '' });

    const grouped = useMemo(() => {
        const map = new Map<string, AdminSubject[]>();

        subjects.forEach((subject) => {
            const key = subject.section || 'Unassigned';
            map.set(key, [...(map.get(key) ?? []), subject]);
        });

        return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
    }, [subjects]);

    const openCreate = () => {
        setEditing(null);
        form.setData({ name: '', section: sections[0] ?? '' });
        form.clearErrors();
        setDialogOpen(true);
    };

    const openEdit = (subject: AdminSubject) => {
        setEditing(subject);
        form.setData({ name: subject.name, section: subject.section });
        form.clearErrors();
        setDialogOpen(true);
    };

    const closeDialog = () => {
        if (form.processing) {
            return;
        }

        setDialogOpen(false);
        setEditing(null);
        form.clearErrors();
    };

    const submit: FormEventHandler = (event) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setDialogOpen(false);
                setEditing(null);
                form.reset();
            },
        };

        if (editing) {
            form.patch(route('admin.subjects.update', editing.id), options);
            return;
        }

        form.post(route('admin.subjects.store'), options);
    };

    const confirmDelete = () => {
        if (!deleting) {
            return;
        }

        router.delete(route('admin.subjects.destroy', deleting.id), {
            preserveScroll: true,
            onFinish: () => setDeleting(null),
        });
    };

    return (
        <AdminLayout title="Subjects & Sections">
            <Head title="Admin · Subjects" />

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 className="text-2xl font-semibold tracking-tight text-[#102b28] sm:text-[28px]">Subjects & sections</h2>
                    <p className="mt-1.5 text-sm text-[#6b7f7b]">
                        Each subject belongs to one section. Proctors choose from these lists when creating an examination session.
                    </p>
                </div>

                <Button
                    type="button"
                    onClick={openCreate}
                    className="h-10 shrink-0 gap-2 rounded-lg bg-[#164f48] px-4 text-[13px] font-semibold text-white hover:bg-[#103f39]"
                >
                    <Plus className="size-4" aria-hidden="true" />
                    New Subject
                </Button>
            </div>

            <div className="mt-4 empty:hidden">
                <FlashMessages />
            </div>

            <div className="mt-5 space-y-4">
                {grouped.length === 0 ? (
                    <Panel>
                        <EmptyState
                            icon={BookOpen}
                            title="No subjects yet."
                            description="Add the first subject and the section that offers it. Proctors will then be able to create sessions for it."
                            action={
                                <Button
                                    type="button"
                                    onClick={openCreate}
                                    className="h-10 gap-2 rounded-lg bg-[#164f48] px-4 text-[13px] font-semibold text-white hover:bg-[#103f39]"
                                >
                                    <Plus className="size-4" aria-hidden="true" />
                                    New Subject
                                </Button>
                            }
                        />
                    </Panel>
                ) : (
                    grouped.map(([section, items]) => (
                        <Panel key={section} title={`Section ${section}`} description={`${items.length} subject${items.length === 1 ? '' : 's'}`}>
                            <ul className="divide-y divide-[#eef3f1]">
                                {items.map((subject) => (
                                    <li key={subject.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#e7f2ef] text-[#1c6b5e]">
                                                <BookOpen className="size-4" aria-hidden="true" />
                                            </span>
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-semibold text-[#1e3834]">{subject.name}</p>
                                                <p className="mt-0.5 text-[11px] text-[#9baba7]">{subject.section}</p>
                                            </div>
                                        </div>

                                        <div className="flex gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => openEdit(subject)}
                                                className="h-8 gap-1.5 rounded-lg border-[#dbe7e3] px-2.5 text-[11px] font-semibold text-[#3c534f]"
                                            >
                                                <Pencil className="size-3.5" aria-hidden="true" />
                                                Edit
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => setDeleting(subject)}
                                                className="h-8 gap-1.5 rounded-lg border-[#e8c8c2] px-2.5 text-[11px] font-semibold text-[#a44037] hover:bg-[#fdf3f2]"
                                            >
                                                <Trash2 className="size-3.5" aria-hidden="true" />
                                                Delete
                                            </Button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </Panel>
                    ))
                )}
            </div>

            <Dialog open={dialogOpen} onOpenChange={(open) => (open ? setDialogOpen(true) : closeDialog())}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{editing ? 'Update Subject' : 'New Subject'}</DialogTitle>
                        <DialogDescription>Choose the section that offers this subject.</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submit} className="space-y-4" noValidate>
                        <div>
                            <Label htmlFor="subject-name">Subject / course</Label>
                            <Input
                                id="subject-name"
                                value={form.data.name}
                                onChange={(event) => form.setData('name', event.target.value)}
                                placeholder="e.g. Networking 2"
                                className="mt-1.5"
                                autoComplete="off"
                            />
                            <InputError message={form.errors.name} className="mt-1.5" />
                        </div>

                        <div>
                            <Label htmlFor="subject-section">Section</Label>
                            <Input
                                id="subject-section"
                                value={form.data.section}
                                onChange={(event) => form.setData('section', event.target.value)}
                                placeholder="e.g. BSIT-3B"
                                list="admin-sections"
                                className="mt-1.5"
                                autoComplete="off"
                            />
                            <datalist id="admin-sections">
                                {sections.map((section) => (
                                    <option key={section} value={section} />
                                ))}
                            </datalist>
                            <p className="mt-1.5 text-[11px] text-[#93a5a1]">
                                Pick an existing section or type a new one, for example BSIT-3B.
                            </p>
                            <InputError message={form.errors.section} className="mt-1.5" />
                        </div>

                        <DialogFooter className="gap-2 pt-2">
                            <Button type="button" variant="outline" onClick={closeDialog} disabled={form.processing}>
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.processing}
                                className="gap-2 bg-[#164f48] text-[13px] font-semibold text-white hover:bg-[#103f39]"
                            >
                                {form.processing && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
                                {editing ? 'Save changes' : 'Create subject'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={deleting !== null} onOpenChange={(open) => (open ? null : setDeleting(null))}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Delete subject</DialogTitle>
                        <DialogDescription>
                            Delete {deleting?.name} from {deleting?.section}? Existing examinations keep their records.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2">
                        <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
                            Cancel
                        </Button>
                        <Button type="button" onClick={confirmDelete} className="bg-[#a44037] text-white hover:bg-[#8f332b]">
                            Delete subject
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AdminLayout>
    );
}
