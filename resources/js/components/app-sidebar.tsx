import { Link, usePage } from '@inertiajs/react';
import {
    CalendarCheck,
    Calculator,
    CalendarX,
    Briefcase,
    Clock,
    Cog,
    Landmark,
    LayoutGrid,
    Megaphone,
    Receipt,
    Users,
    UserCircle,
    PartyPopper,
    ShieldCheck,
    SlidersHorizontal,
    Utensils,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import type { NavItem } from '@/types';

const mainNavItems: NavItem[] = [
    { title: 'Dashboard', href: '/dashboard', icon: LayoutGrid },
    { title: 'Attendance', href: '/attendance', icon: Clock },
    { title: 'Leave', href: '/leaves', icon: CalendarCheck },
    { title: 'Payslip', href: '/payslip', icon: Receipt },
    { title: 'Profile', href: '/my-profile', icon: UserCircle },
    { title: 'Job', href: '/job', icon: Briefcase },
    { title: 'Employees', href: '/employees', icon: Users },
];

const adminNavItems: NavItem[] = [
    { title: 'HR Dashboard', href: '/admin/dashboard', icon: ShieldCheck },
    { title: 'Employees', href: '/employees', icon: Users },
    { title: 'Leave Requests', href: '/admin/leave-requests', icon: CalendarX },
    { title: 'Facilities', href: '/admin/facilities', icon: Utensils },
    {
        title: 'Leave Types',
        href: '/admin/leave-types',
        icon: SlidersHorizontal,
    },
    { title: 'Payslips', href: '/admin/payslips', icon: Receipt },
    { title: 'Tax Settings', href: '/admin/tax', icon: Landmark },
    { title: 'Employee Tax', href: '/admin/tax/employees', icon: Calculator },
    { title: 'Announcements', href: '/admin/announcements', icon: Megaphone },
    { title: 'Holidays & Weekend', href: '/admin/holidays', icon: PartyPopper },
    { title: 'Add Employee', href: '/admin/employees/create', icon: Cog },
];

export function AppSidebar() {
    const { auth } = usePage<{ auth: { is_admin: boolean } }>().props;

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/dashboard" prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                {auth.is_admin && (
                    <NavMain items={adminNavItems} label="Admin" />
                )}
                <NavMain
                    items={
                        auth.is_admin
                            ? mainNavItems.filter(
                                  (i) => i.href !== '/employees',
                              )
                            : mainNavItems
                    }
                />
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
