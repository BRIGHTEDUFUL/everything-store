import { Link } from "@tanstack/react-router";

interface BrandLogoProps {
  name?: string;
  size?: "sm" | "md" | "lg" | "xl";
  light?: boolean;
  showIcon?: boolean;
  showWordmark?: boolean;
  to?: string;
  className?: string;
}

export function BrandLogo({
  name = "Akoma Market",
  size = "sm",
  light = false,
  showIcon = true,
  showWordmark = true,
  to = "/",
  className = "",
}: BrandLogoProps) {
  const iconSizeClasses = {
    sm: "h-8 w-8 rounded-xl",
    md: "h-10 w-10 rounded-2xl",
    lg: "h-14 w-14 rounded-2xl",
    xl: "h-16 w-16 rounded-3xl",
  };

  const textSizeClasses = {
    sm: "text-2xl md:text-3xl",
    md: "text-3xl md:text-4xl",
    lg: "text-5xl md:text-6xl",
    xl: "text-6xl md:text-7xl",
  };

  const badgeSizeClasses = {
    sm: "text-[10px] tracking-widest",
    md: "text-[11px] tracking-widest",
    lg: "text-xs tracking-widest",
    xl: "text-sm tracking-widest",
  };

  const content = (
    <div className={`inline-flex items-center gap-3 transition-transform hover:scale-[1.01] ${className}`}>
      {showIcon && (
        <span
          className={`relative grid place-items-center shrink-0 shadow-sm border ${
            iconSizeClasses[size]
          } ${
            light
              ? "bg-[#1E1B18] border-white/15 text-[#FAF7F2]"
              : "bg-[#1C1A17] border-black/10 text-[#FAF7F2]"
          }`}
          aria-hidden="true"
        >
          {/* Stylized Akoma Adinkra Heart Emblem */}
          <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none">
            <path
              d="M 16 26.5
                 C 15.6 26.5 9 20.8 7.5 16.5
                 C 6 12 9 8.5 12.8 8.5
                 C 15 8.5 16 10 16 10
                 C 16 10 17 8.5 19.2 8.5
                 C 23 8.5 26 12 24.5 16.5
                 C 23 20.8 16.4 26.5 16 26.5 Z"
              stroke="#FAF7F2"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M 13 18 Q 16 16 19 18" stroke="#FAF7F2" strokeWidth="1.75" strokeLinecap="round" />
            <circle cx="16" cy="12.5" r="2" fill="var(--accent)" />
          </svg>
          <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-accent ring-2 ring-[#1C1A17]" />
        </span>
      )}

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span
            className={`font-display italic tracking-tight select-none ${textSizeClasses[size]} ${
              light ? "text-primary-foreground" : "text-foreground"
            }`}
          >
            Akoma<span className="text-accent not-italic">.</span>
          </span>
          <span
            className={`font-sans font-semibold uppercase opacity-75 ${badgeSizeClasses[size]} ${
              light ? "text-primary-foreground/80" : "text-muted-foreground"
            }`}
          >
            Market
          </span>
        </div>
      )}
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="inline-block outline-none" aria-label={`${name} homepage`}>
        {content}
      </Link>
    );
  }

  return content;
}
