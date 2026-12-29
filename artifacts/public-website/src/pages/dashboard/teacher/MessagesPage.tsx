import DashboardLayout from "@/components/dashboard/DashboardLayout";
import MessagesView from "@/components/dashboard/MessagesView";
import { teacherNavItems } from "./shared";

export default function TeacherMessagesPage() {
  return (
    <DashboardLayout
      navItems={teacherNavItems}
      roleLabel="معلم"
      roleBadgeClass="text-blue-400"
      pageTitle="الرسائل"
    >
      <MessagesView />
    </DashboardLayout>
  );
}
