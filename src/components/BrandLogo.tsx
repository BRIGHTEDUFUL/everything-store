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
  name = "Everyday",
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

  const initial = name.charAt(0).toUpperCase();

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
          {/* Stylized monogram emblem with accent dot */}
          <span className="font-display italic font-bold leading-none select-none text-[1.15em] tracking-tighter">
            {initial}
          </span>
          <span className="absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-accent ring-2 ring-[#1C1A17]" />
        </span>
      )}

      {showWordmark && (
        <span
          className={`font-display italic tracking-tight select-none leading-none ${textSizeClasses[size]} ${
            light ? "text-primary-foreground" : "text-foreground"
          }`}
        >
          {name}
          <span className="text-accent not-italic">.</span>
        </span>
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
