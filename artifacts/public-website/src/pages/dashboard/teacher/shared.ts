import type { NavItem } from "@/components/dashboard/DashboardLayout";
import { Home, Calendar, Users, BookOpen, ClipboardList, BarChart2, Wallet, MessageSquare, Library, Bell } from "lucide-react";

export const teacherNavItems: NavItem[] = [
  { label: "الرئيسية",            icon: Home,          href: "/dashboard/teacher" },
  { label: "جدولي",               icon: Calendar,      href: "/dashboard/teacher/schedule" },
  { label: "طلابي",               icon: Users,         href: "/dashboard/teacher/students" },
  { label: "الجلسات",             icon: BookOpen,      href: "/dashboard/teacher/sessions" },
  { label: "الواجبات",            icon: ClipboardList, href: "/dashboard/teacher/homework" },
  { label: "المكتبة التعليمية",   icon: Library,       href: "/dashboard/teacher/resources" },
  { label: "التقارير",            icon: BarChart2,     href: "/dashboard/teacher/reports" },
  { label: "المستحقات والشهادات", icon: Wallet,        href: "/dashboard/teacher/earnings" },
  { label: "الإشعارات",           icon: Bell,          href: "/dashboard/teacher/notifications" },
  { label: "الرسائل",             icon: MessageSquare, href: "/dashboard/teacher/messages" },
];
