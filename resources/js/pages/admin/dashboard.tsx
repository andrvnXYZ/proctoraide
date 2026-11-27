import AdminLayout from '@/layouts/admin-layout';
import { type AdminStats } from '@/types/admin';
import { Head, Link } from '@inertiajs/react';
import { BookOpen, GraduationCap, ShieldCheck, UserCog, Users } from 'lucide-react';

interface DashboardProps {
    stats: AdminStats;
}

export default function AdminDashboard({ stats }: DashboardProps) {
    const cards = [
        { label: 'Students', value: stats.students, icon: GraduationCap, href: route('admin.users.index') },
        { label: 'Proctors', value: stats.proctors, icon: ShieldCheck, href: route('admin.users.index') },
        { label: 'Administrators', value: stats.admins, icon: UserCog, href: route('admin.users.index') },
        { label: 'Subjects', value: stats.subjects, icon: BookOpen, href: route('admin.subjects.index') },
        { label: 'Sections', value: stats.sections, icon: Users, href: route('admin.subjects.index') },
    ];

    return (
        <AdminLayout title="Administration">
            <Head title="Admin Dashboard" />

            <div>
                <h2 className="text-2xl font-semibold tracking-tight text-[#102b28] sm:text-[28px]">Administration</h2>
                <p className="mt-1.5 text-sm text-[#6b7f7b]">Manage every account and the subjects offered to each section.</p>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {cards.map((card) => {
                    const Icon = card.icon;

                    return (
                        <Link
                            key={card.label}
                            href={card.href}
                            className="group rounded-xl border border-[#e2ebe7] bg-white px-5 py-4 transition-colors hover:border-[#bcd6cf] hover:bg-[#fbfdfc]"
                        >
                            <div className="flex items-center justify-between">
                                <p className="text-[10px] font-semibold tracking-[0.16em] text-[#9baba7] uppercase">{card.label}</p>
                                <Icon className="size-4 text-[#a9c8c0]" aria-hidden="true" />
                            </div>
                            <p className="mt-1 text-2xl font-semibold tracking-tight text-[#102b28] tabular-nums">{card.value}</p>
                        </Link>
                    );
                })}
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-2">
                <section className="rounded-xl border border-[#e2ebe7] bg-white p-6">
                    <h3 className="text-[15px] font-semibold text-[#102b28]">User accounts</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#93a5a1]">
                        Create student, proctor, or administrator accounts and update or delete any of them.
                    </p>
                    <Link
                        href={route('admin.users.index')}
                        className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-[#164f48] px-3.5 text-[13px] font-semibold text-white hover:bg-[#103f39]"
                    >
                        <Users className="size-4" aria-hidden="true" />
                        Manage users
                    </Link>
                </section>

                <section className="rounded-xl border border-[#e2ebe7] bg-white p-6">
                    <h3 className="text-[15px] font-semibold text-[#102b28]">Subjects per section</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#93a5a1]">
                        Add, rename, or remove the subjects each section offers. Proctors can only pick subjects from the sections they handle.
                    </p>
                    <Link
                        href={route('admin.subjects.index')}
                        className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-[#164f48] px-3.5 text-[13px] font-semibold text-white hover:bg-[#103f39]"
                    >
                        <BookOpen className="size-4" aria-hidden="true" />
                        Manage subjects
                    </Link>
                </section>
            </div>
        </AdminLayout>
    );
}
