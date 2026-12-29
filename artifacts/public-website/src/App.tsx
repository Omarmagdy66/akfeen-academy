import { lazy, Suspense, useEffect } from "react";
import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import AkfeenLogo from "@/components/AkfeenLogo";
import { queryClient } from "@/lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth, dashboardPathForRole } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import ErrorBoundary from "@/components/ErrorBoundary";
import HomePage from "@/pages/HomePage";
import LoginPage from "@/pages/LoginPage";
import NotFound from "@/pages/not-found";

// Lazy-loaded public & auth pages
const AboutPage = lazy(() => import("@/pages/AboutPage"));
const ProgramsPage = lazy(() => import("@/pages/ProgramsPage"));
const PackagesPage = lazy(() => import("@/pages/PackagesPage"));
const TeachersPage = lazy(() => import("@/pages/TeachersPage"));
const TestimonialsPage = lazy(() => import("@/pages/TestimonialsPage"));
const FAQPage = lazy(() => import("@/pages/FAQPage"));
const ContactPage = lazy(() => import("@/pages/ContactPage"));
const PrivacyPage = lazy(() => import("@/pages/PrivacyPage"));
const TermsPage = lazy(() => import("@/pages/TermsPage"));
const VerifyCertificatePage = lazy(() => import("@/pages/VerifyCertificatePage"));
const BookTrialPage = lazy(() => import("@/pages/BookTrialPage"));
const RegisterPage = lazy(() => import("@/pages/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("@/pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("@/pages/ResetPasswordPage"));

// Lazy-loaded shared dashboard pages
const AccountSettingsPage = lazy(() => import("@/pages/dashboard/AccountSettingsPage"));
const ClassroomPage = lazy(() => import("@/pages/dashboard/ClassroomPage"));
const ResourcesLibraryPage = lazy(() => import("@/pages/dashboard/ResourcesLibraryPage"));

// Lazy-loaded student dashboard pages
const StudentDashboard = lazy(() => import("@/pages/dashboard/StudentDashboard"));
const StudentSessionsPage = lazy(() => import("@/pages/dashboard/student/SessionsPage"));
const StudentHifzPage = lazy(() => import("@/pages/dashboard/student/HifzPage"));
const StudentAiReciterPage = lazy(() => import("@/pages/dashboard/student/AiReciterPage"));
const StudentHifzPlanPage = lazy(() => import("@/pages/dashboard/student/HifzPlanPage"));
const StudentHomeworkPage = lazy(() => import("@/pages/dashboard/student/HomeworkPage"));
const StudentReportsPage = lazy(() => import("@/pages/dashboard/student/ReportsPage"));
const StudentAchievementsPage = lazy(() => import("@/pages/dashboard/student/AchievementsPage"));
const StudentBillingPage = lazy(() => import("@/pages/dashboard/student/BillingPage"));
const StudentNotificationsPage = lazy(() => import("@/pages/dashboard/student/NotificationsPage"));
const StudentMessagesPage = lazy(() => import("@/pages/dashboard/student/MessagesPage"));

// Lazy-loaded teacher dashboard pages
const TeacherDashboard = lazy(() => import("@/pages/dashboard/TeacherDashboard"));
const TeacherSchedulePage = lazy(() => import("@/pages/dashboard/teacher/SchedulePage"));
const TeacherStudentsPage = lazy(() => import("@/pages/dashboard/teacher/StudentsPage"));
const TeacherSessionsPage = lazy(() => import("@/pages/dashboard/teacher/SessionsPage"));
const TeacherHomeworkPage = lazy(() => import("@/pages/dashboard/teacher/HomeworkPage"));
const TeacherReportsPage = lazy(() => import("@/pages/dashboard/teacher/ReportsPage"));
const TeacherEarningsPage = lazy(() => import("@/pages/dashboard/teacher/EarningsPage"));
const TeacherNotificationsPage = lazy(() => import("@/pages/dashboard/teacher/NotificationsPage"));
const TeacherMessagesPage = lazy(() => import("@/pages/dashboard/teacher/MessagesPage"));

// Lazy-loaded admin dashboard pages
const AdminDashboard = lazy(() => import("@/pages/dashboard/AdminDashboard"));
const AdminStudentsPage = lazy(() => import("@/pages/dashboard/admin/StudentsPage"));
const AdminTeachersPage = lazy(() => import("@/pages/dashboard/admin/TeachersPage"));
const AdminSessionsPage = lazy(() => import("@/pages/dashboard/admin/SessionsPage"));
const AdminPackagesPage = lazy(() => import("@/pages/dashboard/admin/PackagesPage"));
const AdminFinancePage = lazy(() => import("@/pages/dashboard/admin/FinancePage"));
const AdminInquiriesPage = lazy(() => import("@/pages/dashboard/admin/InquiriesPage"));
const AdminReportsPage = lazy(() => import("@/pages/dashboard/admin/ReportsPage"));
const AdminNotificationsPage = lazy(() => import("@/pages/dashboard/admin/NotificationsPage"));
const AdminSettingsPage = lazy(() => import("@/pages/dashboard/admin/SettingsPage"));

// Lazy-loaded parent dashboard pages
const ParentDashboard = lazy(() => import("@/pages/dashboard/ParentDashboard"));
const ParentChildrenPage = lazy(() => import("@/pages/dashboard/parent/ChildrenPage"));
const ParentSessionsPage = lazy(() => import("@/pages/dashboard/parent/SessionsPage"));
const ParentHomeworkPage = lazy(() => import("@/pages/dashboard/parent/HomeworkPage"));
const ParentReportsPage = lazy(() => import("@/pages/dashboard/parent/ReportsPage"));
const ParentBillingPage = lazy(() => import("@/pages/dashboard/parent/BillingPage"));
const ParentNotificationsPage = lazy(() => import("@/pages/dashboard/parent/NotificationsPage"));
const ParentMessagesPage = lazy(() => import("@/pages/dashboard/parent/MessagesPage"));

function RouteFallback() {
  return (
    <div className="min-h-screen bg-[#0B1F14] flex items-center justify-center" dir="rtl">
      <div className="text-center">
        <AkfeenLogo variant="mark" size="lg" pulse className="mb-4" />
        <p className="text-[#C8B89A] text-sm">جاري تحميل الصفحة...</p>
      </div>
    </div>
  );
}

function ScrollToTop() {
  const [location] = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);
  return null;
}

function DashboardRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <RouteFallback />;
  if (!user) return <Redirect to="/login" />;
  return <Redirect to={dashboardPathForRole(user.role)} />;
}

function Router() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Switch>
        {/* Public marketing pages */}
        <Route path="/" component={HomePage} />
        <Route path="/about" component={AboutPage} />
        <Route path="/programs" component={ProgramsPage} />
        <Route path="/packages" component={PackagesPage} />
        <Route path="/teachers" component={TeachersPage} />
        <Route path="/testimonials" component={TestimonialsPage} />
        <Route path="/faq" component={FAQPage} />
        <Route path="/contact" component={ContactPage} />
        <Route path="/privacy" component={PrivacyPage} />
        <Route path="/terms" component={TermsPage} />
        <Route path="/verify" component={VerifyCertificatePage} />
        <Route path="/verify/:code" component={VerifyCertificatePage} />
        <Route path="/book-trial" component={BookTrialPage} />

        {/* Auth pages */}
        <Route path="/login" component={LoginPage} />
        <Route path="/register" component={RegisterPage} />
        <Route path="/forgot-password" component={ForgotPasswordPage} />
        <Route path="/reset-password" component={ResetPasswordPage} />

        {/* Dashboard redirect */}
        <Route path="/dashboard">
          <DashboardRedirect />
        </Route>

        {/* Protected role dashboards */}
        <Route path="/dashboard/student">
          <ProtectedRoute component={StudentDashboard} allowedRoles={["student"]} />
        </Route>
        <Route path="/dashboard/student/sessions">
          <ProtectedRoute component={StudentSessionsPage} allowedRoles={["student"]} />
        </Route>
        <Route path="/dashboard/student/hifz">
          <ProtectedRoute component={StudentHifzPage} allowedRoles={["student"]} />
        </Route>
        <Route path="/dashboard/student/ai-tutor">
          <ProtectedRoute component={StudentAiReciterPage} allowedRoles={["student"]} />
        </Route>
        <Route path="/dashboard/student/hifz-plan">
          <ProtectedRoute component={StudentHifzPlanPage} allowedRoles={["student"]} />
        </Route>
        <Route path="/dashboard/student/homework">
          <ProtectedRoute component={StudentHomeworkPage} allowedRoles={["student"]} />
        </Route>
        <Route path="/dashboard/student/reports">
          <ProtectedRoute component={StudentReportsPage} allowedRoles={["student"]} />
        </Route>
        <Route path="/dashboard/student/achievements">
          <ProtectedRoute component={StudentAchievementsPage} allowedRoles={["student"]} />
        </Route>
        <Route path="/dashboard/student/billing">
          <ProtectedRoute component={StudentBillingPage} allowedRoles={["student"]} />
        </Route>
        <Route path="/dashboard/student/notifications">
          <ProtectedRoute component={StudentNotificationsPage} allowedRoles={["student"]} />
        </Route>
        <Route path="/dashboard/student/messages">
          <ProtectedRoute component={StudentMessagesPage} allowedRoles={["student"]} />
        </Route>
        <Route path="/dashboard/account">
          <ProtectedRoute
            component={AccountSettingsPage}
            allowedRoles={["student", "teacher", "parent", "admin"]}
          />
        </Route>
        <Route path="/dashboard/classroom/:sessionId">
          <ProtectedRoute
            component={ClassroomPage}
            allowedRoles={["student", "teacher", "admin"]}
          />
        </Route>
        <Route path="/dashboard/teacher">
          <ProtectedRoute component={TeacherDashboard} allowedRoles={["teacher"]} />
        </Route>
        <Route path="/dashboard/teacher/schedule">
          <ProtectedRoute component={TeacherSchedulePage} allowedRoles={["teacher"]} />
        </Route>
        <Route path="/dashboard/teacher/students">
          <ProtectedRoute component={TeacherStudentsPage} allowedRoles={["teacher"]} />
        </Route>
        <Route path="/dashboard/teacher/sessions">
          <ProtectedRoute component={TeacherSessionsPage} allowedRoles={["teacher"]} />
        </Route>
        <Route path="/dashboard/teacher/homework">
          <ProtectedRoute component={TeacherHomeworkPage} allowedRoles={["teacher"]} />
        </Route>
        <Route path="/dashboard/teacher/resources">
          <ProtectedRoute component={ResourcesLibraryPage} allowedRoles={["teacher", "admin"]} />
        </Route>
        <Route path="/dashboard/teacher/reports">
          <ProtectedRoute component={TeacherReportsPage} allowedRoles={["teacher"]} />
        </Route>
        <Route path="/dashboard/teacher/earnings">
          <ProtectedRoute component={TeacherEarningsPage} allowedRoles={["teacher"]} />
        </Route>
        <Route path="/dashboard/teacher/notifications">
          <ProtectedRoute component={TeacherNotificationsPage} allowedRoles={["teacher"]} />
        </Route>
        <Route path="/dashboard/teacher/messages">
          <ProtectedRoute component={TeacherMessagesPage} allowedRoles={["teacher"]} />
        </Route>
        <Route path="/dashboard/admin">
          <ProtectedRoute component={AdminDashboard} allowedRoles={["admin"]} />
        </Route>
        <Route path="/dashboard/admin/students">
          <ProtectedRoute component={AdminStudentsPage} allowedRoles={["admin"]} />
        </Route>
        <Route path="/dashboard/admin/teachers">
          <ProtectedRoute component={AdminTeachersPage} allowedRoles={["admin"]} />
        </Route>
        <Route path="/dashboard/admin/sessions">
          <ProtectedRoute component={AdminSessionsPage} allowedRoles={["admin"]} />
        </Route>
        <Route path="/dashboard/admin/packages">
          <ProtectedRoute component={AdminPackagesPage} allowedRoles={["admin"]} />
        </Route>
        <Route path="/dashboard/admin/resources">
          <ProtectedRoute component={ResourcesLibraryPage} allowedRoles={["admin"]} />
        </Route>
        <Route path="/dashboard/admin/finance">
          <ProtectedRoute component={AdminFinancePage} allowedRoles={["admin"]} />
        </Route>
        <Route path="/dashboard/admin/inquiries">
          <ProtectedRoute component={AdminInquiriesPage} allowedRoles={["admin"]} />
        </Route>
        <Route path="/dashboard/admin/reports">
          <ProtectedRoute component={AdminReportsPage} allowedRoles={["admin"]} />
        </Route>
        <Route path="/dashboard/admin/notifications">
          <ProtectedRoute component={AdminNotificationsPage} allowedRoles={["admin"]} />
        </Route>
        <Route path="/dashboard/admin/settings">
          <ProtectedRoute component={AdminSettingsPage} allowedRoles={["admin"]} />
        </Route>
        <Route path="/dashboard/parent">
          <ProtectedRoute component={ParentDashboard} allowedRoles={["parent"]} />
        </Route>
        <Route path="/dashboard/parent/children">
          <ProtectedRoute component={ParentChildrenPage} allowedRoles={["parent"]} />
        </Route>
        <Route path="/dashboard/parent/sessions">
          <ProtectedRoute component={ParentSessionsPage} allowedRoles={["parent"]} />
        </Route>
        <Route path="/dashboard/parent/homework">
          <ProtectedRoute component={ParentHomeworkPage} allowedRoles={["parent"]} />
        </Route>
        <Route path="/dashboard/parent/reports">
          <ProtectedRoute component={ParentReportsPage} allowedRoles={["parent"]} />
        </Route>
        <Route path="/dashboard/parent/billing">
          <ProtectedRoute component={ParentBillingPage} allowedRoles={["parent"]} />
        </Route>
        <Route path="/dashboard/parent/notifications">
          <ProtectedRoute component={ParentNotificationsPage} allowedRoles={["parent"]} />
        </Route>
        <Route path="/dashboard/parent/messages">
          <ProtectedRoute component={ParentMessagesPage} allowedRoles={["parent"]} />
        </Route>

        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <ScrollToTop />
          <AuthProvider>
            <ErrorBoundary>
              <Router />
            </ErrorBoundary>
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
