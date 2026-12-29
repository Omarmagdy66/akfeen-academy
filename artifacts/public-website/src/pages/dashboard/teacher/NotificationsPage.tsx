import UserNotificationsView from "@/components/dashboard/UserNotificationsView";
import { teacherNavItems } from "./shared";

export default function TeacherNotificationsPage() {
  return (
    <UserNotificationsView
      navItems={teacherNavItems}
      roleLabel="معلم"
      roleBadgeClass="text-blue-400"
    />
  );
}
