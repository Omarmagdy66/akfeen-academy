import DashboardLayout from "@/components/dashboard/DashboardLayout";
import MessagesView from "@/components/dashboard/MessagesView";
import { parentNavItems } from "./shared";

export default function ParentMessagesPage() {
  return (
    <DashboardLayout
      navItems={parentNavItems}
      roleLabel="ولي أمر"
      roleBadgeClass="text-emerald-400"
      pageTitle="الرسائل"
    >
      <MessagesView />
    </DashboardLayout>
  );
}
