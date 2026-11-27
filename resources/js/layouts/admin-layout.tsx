import BrandMark from '@/components/auth/brand-mark';
import { useInitials } from '@/hooks/use-initials';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { BookOpen, LayoutDashboard, LogOut, UserCog, Users, type LucideIcon } from 'lucide-react';

type NavigationItem = {
    label: string;
    href: string;
    icon: LucideIcon;
};

const navigation: NavigationItem[] = [
    { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Users', href: '/admin/users', icon: Users },
    { label: 'Subjects & Sections', href: '/admin/subjects', icon: BookOpen },
];

export default function AdminLayout({ title, children }: { title: string; children: React.ReactNode }) {
    const { url, props } = usePage<SharedData>();
    const user = props.auth.user;
    const getInitials = useInitials();
    const currentPath = url.split('?')[0];

    return (
        <div className="min-h-svh bg-[#f7faf9] text-[#123c37]">
            <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col bg-[#0b3b3d] text-white lg:flex">
                <div className="flex items-center px-5 py-6">
                    <Link href="/admin/dashboard" aria-label="ProctorAide admin dashboard">
                        <BrandMark linked={false} variant="light" iconClassName="size-10" wordmarkClassName="text-xl" />
                    </Link>
                </div>

                <div className="px-5">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-white/70 uppercase">
                        <UserCog className="size-3.5" aria-hidden="true" />
                        Administrator
                    </span>
                </div>

                <nav aria-label="Administration" className="mt-7 min-h-0 flex-1 space-y-1 overflow-y-auto px-3">
                    {navigation.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentPath === item.href || currentPath.startsWith(`${item.href}/`);

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                aria-current={isActive ? 'page' : undefined}
                                className={cn(
                                    'flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                                    isActive ? 'bg-white/[0.13] text-white' : 'text-white/70 hover:bg-white/[0.06] hover:text-white',
                                )}
                            >
                                <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                                <span className="truncate">{item.label}</span>
                            </Link>
                        );
                    })}
                </nav>

                <div className="border-t border-white/10 p-4">
                    <div className="flex items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#f4e9c7] text-sm font-bold text-[#3b4527]">
                            {getInitials(user.name)}
                        </span>
                        <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-white">{user.name}</p>
                            <p className="truncate text-[11px] text-white/60">{user.email}</p>
                        </div>
                    </div>

                    <Link
                        href={route('logout')}
                        method="post"
                        as="button"
                        className="mt-4 flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                        <LogOut className="size-[18px]" aria-hidden="true" />
                        Sign Out
                    </Link>
                </div>
            </aside>

            <div className="lg:pl-[264px]">
                <header className="sticky top-0 z-30 border-b border-[#e2ebe7] bg-white/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-10">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h1 className="text-lg font-semibold tracking-tight text-[#102b28]">{title}</h1>

                        <nav aria-label="Administration" className="flex gap-1 overflow-x-auto lg:hidden">
                            {navigation.map((item) => {
                                const isActive = currentPath === item.href || currentPath.startsWith(`${item.href}/`);

                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        className={cn(
                                            'rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap',
                                            isActive ? 'bg-[#164f48] text-white' : 'text-[#4d6661] hover:bg-[#eef5f2]',
                                        )}
                                    >
                                        {item.label}
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>
                </header>

                <main className="px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
                    <div className="mx-auto w-full max-w-[1280px]">{children}</div>
                </main>
            </div>
        </div>
    );
}
