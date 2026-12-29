import { Link, Redirect } from "wouter";
import { useAuth, dashboardPathForRole, type Role } from "@/contexts/AuthContext";
import { ShieldAlert } from "lucide-react";
import AkfeenLogo from "@/components/AkfeenLogo";
import type { ComponentType } from "react";

interface ProtectedRouteProps {
  component: ComponentType;
  allowedRoles?: Role[];
}

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-[#0B1F14] flex items-center justify-center" dir="rtl">
      <div className="text-center">
        <AkfeenLogo variant="mark" size="lg" pulse className="mb-4" />
        <p className="text-[#C8B89A] text-sm">جاري التحقق من هويتك...</p>
      </div>
    </div>
  );
}

function UnauthorizedScreen({ userRole }: { userRole: Role }) {
  return (
    <div className="min-h-screen bg-[#0B1F14] flex items-center justify-center px-4" dir="rtl">
      <div className="text-center max-w-sm">
        <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-8 h-8 text-red-400" />
        </div>
        <h2 className="text-[#F0E6D3] font-bold text-xl mb-2">غير مصرّح</h2>
        <p className="text-[#C8B89A] text-sm mb-6">ليس لديك صلاحية الوصول إلى هذه الصفحة.</p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link href={dashboardPathForRole(userRole)}>
            <span className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl btn-gold text-sm font-bold cursor-pointer">
              العودة إلى لوحة التحكم
            </span>
          </Link>
          <Link href="/">
            <span className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl btn-outline-gold text-sm font-bold cursor-pointer">
              الصفحة الرئيسية
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ProtectedRoute({ component: Component, allowedRoles }: ProtectedRouteProps) {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;
  if (!user) return <Redirect to="/login" />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <UnauthorizedScreen userRole={user.role} />;
  }

  return <Component />;
}
