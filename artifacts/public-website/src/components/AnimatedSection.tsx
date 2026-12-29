import { useEffect, useRef, useState, type ReactNode } from "react";

interface AnimatedSectionProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

export default function AnimatedSection({
  children,
  className = "",
  delay = 0,
}: AnimatedSectionProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  });

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el) return;

    const revealIfNear = () => {
      const rect = el.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 100) {
        setVisible(true);
        return true;
      }
      return false;
    };

    if (revealIfNear()) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting || e.boundingClientRect.top <= window.innerHeight + 100)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.01, rootMargin: "0px 0px 80px 0px" },
    );
    observer.observe(el);

    const onScroll = () => {
      if (revealIfNear()) {
        observer.disconnect();
        window.removeEventListener("scroll", onScroll);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // Safety fallback so fast jumps can never leave sections permanently hidden
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, 900);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
    };
  }, [visible]);

  return (
    <div
      ref={ref}
      style={delay > 0 ? { transitionDelay: `${Math.min(delay, 350)}ms` } : undefined}
      className={`transition-all duration-500 ease-out will-change-[opacity,transform] ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"
      } ${className}`}
    >
      {children}
    </div>
  );
}
