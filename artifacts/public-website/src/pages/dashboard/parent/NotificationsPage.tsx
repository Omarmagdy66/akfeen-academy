import UserNotificationsView from "@/components/dashboard/UserNotificationsView";
import { parentNavItems } from "./shared";

export default function ParentNotificationsPage() {
  return (
    <UserNotificationsView
      navItems={parentNavItems}
      roleLabel="ولي أمر"
      roleBadgeClass="text-emerald-400"
    />
  );
}
