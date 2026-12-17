import { useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { usePerformance } from "../lib/perfContext";

export function SurfacePanel({
  children,
  className = "",
  hover = false,
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div
      className={`cc-surface rounded-2xl ${hover ? "cc-card-lift" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "mint";
  children: ReactNode;
}

export function MagneticButton({
  variant = "primary",
  children,
  className = "",
  disabled,
  ...rest
}: MagneticButtonProps) {
  const { performanceMode, reducedMotion } = usePerformance();
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const enableMagnetic = !performanceMode && !reducedMotion && !disabled;

  const variants: Record<string, string> = {
    primary: "bg-[#F5F3EE] text-[#070709] hover:bg-[#E7E3D9] font-medium",
    secondary: "bg-[#15151C] text-[#F5F3EE] border border-white/10 hover:border-white/20 hover:bg-[#1C1C25]",
    mint: "bg-[#34D399] text-[#070709] hover:bg-[#2CC48D] font-medium",
    danger: "bg-[#1F1215] text-[#FCA5A5] border border-[#5B212A] hover:bg-[#2B171B]",
  };

  return (
    <button
      ref={btnRef}
      disabled={disabled}
      onMouseMove={(e) => {
        if (!enableMagnetic || !btnRef.current) return;
        const rect = btnRef.current.getBoundingClientRect();
        const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 6;
        const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 5;
        setOffset({ x: dx, y: dy });
      }}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      style={
        enableMagnetic
          ? { transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }
          : undefined
      }
      className={`transition-transform duration-150 ease-out active:scale-[0.98] disabled:opacity-45 cursor-pointer ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function StatusBadge({
  tone = "neutral",
  label,
  pulse = false,
}: {
  tone?: "mint" | "gold" | "cyan" | "danger" | "neutral";
  label: string;
  pulse?: boolean;
}) {
  const styles: Record<string, { bg: string; dot: string; text: string }> = {
    mint: { bg: "bg-[#34D399]/10 border-[#34D399]/25", dot: "bg-[#34D399]", text: "text-[#34D399]" },
    gold: { bg: "bg-[#D4AF37]/10 border-[#D4AF37]/25", dot: "bg-[#D4AF37]", text: "text-[#EAB308]" },
    cyan: { bg: "bg-[#38BDF8]/10 border-[#38BDF8]/25", dot: "bg-[#38BDF8]", text: "text-[#38BDF8]" },
    danger: { bg: "bg-[#EF4444]/10 border-[#EF4444]/25", dot: "bg-[#EF4444]", text: "text-[#FCA5A5]" },
    neutral: { bg: "bg-white/5 border-white/10", dot: "bg-[#71717A]", text: "text-[#B8B2A6]" },
  };
  const s = styles[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-mono text-[10px] uppercase tracking-wider ${s.bg} ${s.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot} ${pulse ? "animate-pulse" : ""}`} />
      {label}
    </span>
  );
}

