import DashboardLayout from "@/components/dashboard/DashboardLayout";
import MessagesView from "@/components/dashboard/MessagesView";
import { studentNavItems } from "./shared";

export default function StudentMessagesPage() {
  return (
    <DashboardLayout
      navItems={studentNavItems}
      roleLabel="طالب"
      roleBadgeClass="text-[#C9A84C]"
      pageTitle="الرسائل"
    >
      <MessagesView />
    </DashboardLayout>
  );
}
