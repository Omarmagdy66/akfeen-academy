import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

interface ErrorBoundaryState {
  hasError: boolean;
}

export default class ErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Uncaught UI error:", error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="min-h-screen bg-[#0B1F14] text-[#F0E6D3] flex items-center justify-center p-4"
        dir="rtl"
      >
        <div className="max-w-md w-full bg-[#162F20] border border-[#C9A84C]/30 rounded-3xl p-8 text-center space-y-5 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-8 h-8 text-red-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#F0E6D3] mb-2">
              حدث خطأ غير متوقع
            </h1>
            <p className="text-sm text-[#C8B89A] leading-relaxed">
              نعتذر عن هذا الخلل. يمكنك إعادة تحميل الصفحة أو العودة إلى الصفحة الرئيسية.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-3 rounded-xl btn-gold text-sm font-bold"
            >
              <RotateCcw className="w-4 h-4" /> إعادة التحميل
            </button>
            <a
              href={import.meta.env.BASE_URL || "/"}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-3 rounded-xl btn-outline-gold text-sm font-bold"
            >
              <Home className="w-4 h-4" /> الرئيسية
            </a>
          </div>
        </div>
      </div>
    );
  }
}
