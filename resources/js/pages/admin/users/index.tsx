import InputError from '@/components/input-error';
import FlashMessages from '@/components/proctor/flash-messages';
import { Panel } from '@/components/proctor/panel';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AdminLayout from '@/layouts/admin-layout';
import { type AdminUser } from '@/types/admin';
import { Head, router, useForm } from '@inertiajs/react';
import { LoaderCircle, Pencil, Plus, Trash2, UserRound } from 'lucide-react';
import { FormEventHandler, useMemo, useState } from 'react';

interface UsersProps {
    users: AdminUser[];
    roles: string[];
}

type UserForm = {
    name: string;
    email: string;
    username: string;
    role: string;
    password: string;
    student_id_number: string;
    year_level: string;
};

const emptyForm: UserForm = {
    name: '',
    email: '',
    username: '',
    role: 'student',
    password: '',
    student_id_number: '',
    year_level: '',
};

const roleStyles: Record<string, string> = {
    admin: 'bg-[#f4e9c7] text-[#6b571f]',
    proctor: 'bg-[#e8eef7] text-[#2f4a6b]',
    student: 'bg-[#e7f2ef] text-[#1c6b5e]',
};

export default function AdminUsersIndex({ users, roles }: UsersProps) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<AdminUser | null>(null);
    const [deleting, setDeleting] = useState<AdminUser | null>(null);
    const [query, setQuery] = useState('');

    const form = useForm<UserForm>({ ...emptyForm });

    const openCreate = () => {
        setEditing(null);
        form.setData({ ...emptyForm });
        form.clearErrors();
        setDialogOpen(true);
    };

    const openEdit = (user: AdminUser) => {
        setEditing(user);
        form.setData({
            name: user.name ?? '',
            email: user.email ?? '',
            username: user.username ?? '',
            role: user.role,
            password: '',
            student_id_number: user.student_id_number ?? '',
            year_level: user.year_level ?? '',
        });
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
            form.patch(route('admin.users.update', editing.id), options);
            return;
        }

        form.post(route('admin.users.store'), options);
    };

    const confirmDelete = () => {
        if (!deleting) {
            return;
        }

        router.delete(route('admin.users.destroy', deleting.id), {
            preserveScroll: true,
            onFinish: () => setDeleting(null),
        });
    };

    const filtered = useMemo(() => {
        const needle = query.trim().toLowerCase();

        if (needle === '') {
            return users;
        }

        return users.filter((user) =>
            [user.name, user.email, user.username, user.role, user.student_id_number]
                .filter(Boolean)
                .some((value) => String(value).toLowerCase().includes(needle)),
        );
    }, [users, query]);

    return (
        <AdminLayout title="Users">
            <Head title="Admin · Users" />

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 className="text-2xl font-semibold tracking-tight text-[#102b28] sm:text-[28px]">User accounts</h2>
                    <p className="mt-1.5 text-sm text-[#6b7f7b]">Create, update, and delete student, proctor, and administrator accounts.</p>
                </div>

                <Button
                    type="button"
                    onClick={openCreate}
                    className="h-10 shrink-0 gap-2 rounded-lg bg-[#164f48] px-4 text-[13px] font-semibold text-white hover:bg-[#103f39]"
                >
                    <Plus className="size-4" aria-hidden="true" />
                    New User
                </Button>
            </div>

            <div className="mt-4 empty:hidden">
                <FlashMessages />
            </div>

            <Panel
                className="mt-5"
                title="Accounts"
                description={`${users.length} account${users.length === 1 ? '' : 's'} in the system.`}
                action={
                    <Input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search accounts"
                        aria-label="Search accounts"
                        className="h-9 w-full text-xs sm:w-60"
                    />
                }
            >
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] text-left">
                        <thead className="bg-[#f4f7f5] text-[10px] font-semibold tracking-[0.16em] text-[#7b8f8a] uppercase">
                            <tr>
                                <th scope="col" className="px-6 py-3.5 font-semibold">
                                    Name
                                </th>
                                <th scope="col" className="px-6 py-3.5 font-semibold">
                                    Sign-in
                                </th>
                                <th scope="col" className="px-6 py-3.5 font-semibold">
                                    Role
                                </th>
                                <th scope="col" className="px-6 py-3.5 font-semibold">
                                    Student ID
                                </th>
                                <th scope="col" className="px-6 py-3.5 text-right font-semibold">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#eef3f1]">
                            {filtered.map((user) => (
                                <tr key={user.id} className="transition-colors hover:bg-[#fafcfb]">
                                    <td className="px-6 py-3.5">
                                        <div className="flex items-center gap-3">
                                            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#e7f2ef] text-[#1c6b5e]">
                                                <UserRound className="size-4" aria-hidden="true" />
                                            </span>
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold text-[#1e3834]">{user.name}</p>
                                                <p className="mt-0.5 text-[11px] text-[#9baba7]">{user.email}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-3.5 text-[13px] text-[#5c6f6b]">
                                        <p className="font-mono text-[12px]">{user.username ?? '—'}</p>
                                        <p className="mt-0.5 text-[11px] text-[#9baba7]">username</p>
                                    </td>
                                    <td className="px-6 py-3.5">
                                        <span
                                            className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${roleStyles[user.role] ?? 'bg-[#f1f5f4] text-[#5c6f6b]'}`}
                                        >
                                            {user.role}
                                        </span>
                                    </td>
                                    <td className="px-6 py-3.5 font-mono text-[12px] text-[#5c6f6b]">{user.student_id_number ?? '—'}</td>
                                    <td className="px-6 py-3.5">
                                        <div className="flex justify-end gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => openEdit(user)}
                                                className="h-8 gap-1.5 rounded-lg border-[#dbe7e3] px-2.5 text-[11px] font-semibold text-[#3c534f]"
                                            >
                                                <Pencil className="size-3.5" aria-hidden="true" />
                                                Edit
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => setDeleting(user)}
                                                className="h-8 gap-1.5 rounded-lg border-[#e8c8c2] px-2.5 text-[11px] font-semibold text-[#a44037] hover:bg-[#fdf3f2]"
                                            >
                                                <Trash2 className="size-3.5" aria-hidden="true" />
                                                Delete
                                            </Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {filtered.length === 0 && <p className="px-6 py-10 text-center text-sm text-[#93a5a1]">No accounts match this search.</p>}
            </Panel>

            <Dialog open={dialogOpen} onOpenChange={(open) => (open ? setDialogOpen(true) : closeDialog())}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>{editing ? 'Update User' : 'New User'}</DialogTitle>
                        <DialogDescription>
                            {editing
                                ? 'Update the account details. Leave the password empty to keep the current one.'
                                : 'Create an account for a student, proctor, or administrator.'}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submit} className="space-y-4" noValidate>
                        <div>
                            <Label htmlFor="user-name">Full name</Label>
                            <Input
                                id="user-name"
                                value={form.data.name}
                                onChange={(event) => form.setData('name', event.target.value)}
                                className="mt-1.5"
                                autoComplete="off"
                            />
                            <InputError message={form.errors.name} className="mt-1.5" />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <Label htmlFor="user-email">Email</Label>
                                <Input
                                    id="user-email"
                                    type="email"
                                    value={form.data.email}
                                    onChange={(event) => form.setData('email', event.target.value)}
                                    className="mt-1.5"
                                    autoComplete="off"
                                />
                                <InputError message={form.errors.email} className="mt-1.5" />
                            </div>

                            <div>
                                <Label htmlFor="user-username">Username</Label>
                                <Input
                                    id="user-username"
                                    value={form.data.username}
                                    onChange={(event) => form.setData('username', event.target.value)}
                                    placeholder="Optional"
                                    className="mt-1.5"
                                    autoComplete="off"
                                />
                                <InputError message={form.errors.username} className="mt-1.5" />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <Label htmlFor="user-role">Role</Label>
                                <select
                                    id="user-role"
                                    value={form.data.role}
                                    onChange={(event) => form.setData('role', event.target.value)}
                                    className="mt-1.5 h-10 w-full rounded-md border border-[#dbe7e3] bg-white px-2.5 text-sm text-[#3c534f] focus:border-[#2d8a7b] focus:ring-[#2d8a7b]/20"
                                >
                                    {roles.map((role) => (
                                        <option key={role} value={role} className="capitalize">
                                            {role}
                                        </option>
                                    ))}
                                </select>
                                <InputError message={form.errors.role} className="mt-1.5" />
                            </div>

                            <div>
                                <Label htmlFor="user-password">{editing ? 'New password (optional)' : 'Password'}</Label>
                                <Input
                                    id="user-password"
                                    type="password"
                                    value={form.data.password}
                                    onChange={(event) => form.setData('password', event.target.value)}
                                    className="mt-1.5"
                                    autoComplete="new-password"
                                />
                                <InputError message={form.errors.password} className="mt-1.5" />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <Label htmlFor="user-student-id">Student ID</Label>
                                <Input
                                    id="user-student-id"
                                    value={form.data.student_id_number}
                                    onChange={(event) => form.setData('student_id_number', event.target.value)}
                                    placeholder="Optional"
                                    className="mt-1.5"
                                    autoComplete="off"
                                />
                                <InputError message={form.errors.student_id_number} className="mt-1.5" />
                            </div>

                            <div>
                                <Label htmlFor="user-year-level">Year level</Label>
                                <Input
                                    id="user-year-level"
                                    value={form.data.year_level}
                                    onChange={(event) => form.setData('year_level', event.target.value)}
                                    placeholder="e.g. 3rd Year"
                                    className="mt-1.5"
                                    autoComplete="off"
                                />
                                <InputError message={form.errors.year_level} className="mt-1.5" />
                            </div>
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
                                {editing ? 'Save changes' : 'Create user'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={deleting !== null} onOpenChange={(open) => (open ? null : setDeleting(null))}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Delete account</DialogTitle>
                        <DialogDescription>
                            Delete {deleting?.name}? This permanently removes the account and cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2">
                        <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
                            Cancel
                        </Button>
                        <Button type="button" onClick={confirmDelete} className="bg-[#a44037] text-white hover:bg-[#8f332b]">
                            Delete account
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AdminLayout>
    );
}
