import type { NavItem } from "@/components/dashboard/DashboardLayout";
import {
  Home,
  BookOpen,
  Target,
  ClipboardList,
  BarChart2,
  Award,
  CreditCard,
  MessageSquare,
  Sparkles,
  CalendarCheck,
  Bell,
} from "lucide-react";

export const studentNavItems: NavItem[] = [
  { label: "الرئيسية", icon: Home, href: "/dashboard/student" },
  { label: "جلساتي", icon: BookOpen, href: "/dashboard/student/sessions" },
  { label: "تتبع الحفظ", icon: Target, href: "/dashboard/student/hifz" },
  { label: "خطة الحفظ", icon: CalendarCheck, href: "/dashboard/student/hifz-plan" },
  { label: "المسمّع الذكي", icon: Sparkles, href: "/dashboard/student/ai-tutor" },
  { label: "الواجبات", icon: ClipboardList, href: "/dashboard/student/homework" },
  { label: "تقاريري", icon: BarChart2, href: "/dashboard/student/reports" },
  { label: "إنجازاتي", icon: Award, href: "/dashboard/student/achievements" },
  { label: "الاشتراك والفواتير", icon: CreditCard, href: "/dashboard/student/billing" },
  { label: "الإشعارات", icon: Bell, href: "/dashboard/student/notifications" },
  { label: "الرسائل", icon: MessageSquare, href: "/dashboard/student/messages" },
];
