interface AkfeenLogoProps {
  variant?: "horizontal" | "stacked" | "mark";
  size?: "sm" | "md" | "lg" | "xl";
  subtitle?: string;
  pulse?: boolean;
  className?: string;
}

const badgeSizeClasses: Record<NonNullable<AkfeenLogoProps["size"]>, string> = {
  sm: "w-9 h-9 rounded-xl",
  md: "w-10 h-10 rounded-full",
  lg: "w-16 h-16 rounded-full",
  xl: "w-20 h-20 rounded-full",
};

const titleSizeClasses: Record<NonNullable<AkfeenLogoProps["size"]>, string> = {
  sm: "text-lg",
  md: "text-2xl",
  lg: "text-3xl",
  xl: "text-4xl",
};

export default function AkfeenLogo({
  variant = "horizontal",
  size = "md",
  subtitle = "أكاديمية القرآن الكريم",
  pulse = false,
  className = "",
}: AkfeenLogoProps) {
  const emblem = (
    <div
      className={`${badgeSizeClasses[size]} bg-[#FEFEFE] ring-1 ring-[#C9A84C]/60 shadow-lg overflow-hidden p-0.5 flex items-center justify-center shrink-0 ${
        pulse ? "animate-pulse" : ""
      }`}
    >
      <img
        src="/logo.png"
        alt="شعار أكاديمية عاكفين"
        className="w-full h-full object-contain"
        decoding="async"
      />
    </div>
  );

  if (variant === "mark") {
    return <div className={`inline-flex items-center justify-center ${className}`}>{emblem}</div>;
  }

  if (variant === "stacked") {
    return (
      <div className={`inline-flex flex-col items-center gap-2.5 ${className}`}>
        {emblem}
        <div className="text-center">
          <span
            className={`${titleSizeClasses[size]} font-black text-[#C9A84C] leading-none block naskh tracking-wide`}
          >
            عاكفين
          </span>
          {subtitle && (
            <span className="text-xs text-[#F0E6D3]/75 font-medium mt-1 block">
              {subtitle}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 sm:gap-3 ${className}`}>
      {emblem}
      <div className="min-w-0">
        <span
          className={`${titleSizeClasses[size]} font-black text-[#C9A84C] leading-none block naskh tracking-wide whitespace-nowrap`}
        >
          عاكفين
        </span>
        {subtitle && (
          <span className="text-[11px] text-[#F0E6D3]/75 font-medium leading-tight mt-0.5 block whitespace-nowrap">
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
