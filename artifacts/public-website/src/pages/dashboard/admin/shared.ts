import type { NavItem } from "@/components/dashboard/DashboardLayout";
import { Shield, Users, UserCheck, Calendar, Package, Wallet, BarChart2, Bell, Inbox, Settings, Library } from "lucide-react";

export const adminNavItems: NavItem[] = [
  { label: "الرئيسية",          icon: Shield,    href: "/dashboard/admin" },
  { label: "الطلاب",            icon: Users,     href: "/dashboard/admin/students" },
  { label: "المعلمون",          icon: UserCheck, href: "/dashboard/admin/teachers" },
  { label: "الجلسات",           icon: Calendar,  href: "/dashboard/admin/sessions" },
  { label: "الباقات",           icon: Package,   href: "/dashboard/admin/packages" },
  { label: "المكتبة التعليمية", icon: Library,   href: "/dashboard/admin/resources" },
  { label: "المالية والرواتب",  icon: Wallet,    href: "/dashboard/admin/finance" },
  { label: "الاستفسارات",       icon: Inbox,     href: "/dashboard/admin/inquiries" },
  { label: "التقارير",          icon: BarChart2, href: "/dashboard/admin/reports" },
  { label: "الإشعارات",         icon: Bell,      href: "/dashboard/admin/notifications" },
  { label: "الإعدادات",         icon: Settings,  href: "/dashboard/admin/settings" },
];
