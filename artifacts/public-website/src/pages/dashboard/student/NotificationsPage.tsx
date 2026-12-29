import UserNotificationsView from "@/components/dashboard/UserNotificationsView";
import { studentNavItems } from "./shared";

export default function StudentNotificationsPage() {
  return (
    <UserNotificationsView
      navItems={studentNavItems}
      roleLabel="طالب"
      roleBadgeClass="text-[#C9A84C]"
    />
  );
}
