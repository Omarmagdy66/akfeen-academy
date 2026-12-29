import type { NavItem } from "@/components/dashboard/DashboardLayout";
import { Home, Users, Calendar, ClipboardList, BarChart2, Bell, CreditCard, MessageSquare } from "lucide-react";

export const parentNavItems: NavItem[] = [
  { label: "الرئيسية",            icon: Home,          href: "/dashboard/parent" },
  { label: "أبنائي",              icon: Users,         href: "/dashboard/parent/children" },
  { label: "الجلسات",             icon: Calendar,      href: "/dashboard/parent/sessions" },
  { label: "الواجبات",            icon: ClipboardList, href: "/dashboard/parent/homework" },
  { label: "التقارير",            icon: BarChart2,     href: "/dashboard/parent/reports" },
  { label: "الاشتراكات والفواتير", icon: CreditCard,   href: "/dashboard/parent/billing" },
  { label: "الإشعارات",           icon: Bell,          href: "/dashboard/parent/notifications" },
  { label: "الرسائل",             icon: MessageSquare, href: "/dashboard/parent/messages" },
];
