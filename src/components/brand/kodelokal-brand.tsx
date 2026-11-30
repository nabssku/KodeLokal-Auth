import * as React from "react";
import { cn } from "@/lib/utils";

export type MascotMood =
  | "hello"
  | "idea"
  | "yay"
  | "hm"
  | "huh"
  | "coding"
  | "sleepy"
  | "top";

const MASCOT_LABELS: Record<MascotMood, string> = {
  hello: "Maskot KodeLokal menyapa",
  idea: "Maskot KodeLokal mendapat ide",
  yay: "Maskot KodeLokal merayakan keberhasilan",
  hm: "Maskot KodeLokal sedang berpikir",
  huh: "Maskot KodeLokal kebingungan",
  coding: "Maskot KodeLokal sedang ngoding",
  sleepy: "Maskot KodeLokal sedang beristirahat",
  top: "Maskot KodeLokal memberi jempol",
};

interface KodeLokalLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  variant?: "wordmark" | "image";
}

export function KodeLokalLogo({
  className,
  size = "md",
  showTagline = false,
  variant = "wordmark",
}: KodeLokalLogoProps) {
  if (variant === "image") {
    const heights = {
      sm: "h-8",
      md: "h-10",
      lg: "h-14",
    };
    return (
      <img
        src="/brand/kodelokal-logo.png"
        alt="KodeLokal — Mitra Digital Anda"
        className={cn(heights[size], "w-auto object-contain select-none", className)}
      />
    );
  }

  const iconSizes = {
    sm: "h-7 w-7",
    md: "h-9 w-9",
    lg: "h-12 w-12",
  };
  const titleSizes = {
    sm: "text-base",
    md: "text-lg",
    lg: "text-2xl",
  };

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <img
        src="/brand/kodelokal-icon.png"
        alt="Ikon KodeLokal"
        className={cn(iconSizes[size], "object-contain shrink-0")}
      />
      <div className="flex flex-col leading-none">
        <span className={cn(titleSizes[size], "font-extrabold tracking-tight")}>
          <span className="text-[#5BA8DC]">kode</span>
          <span className="text-[#EB6E1F]">lokal</span>
        </span>
        {showTagline ? (
          <span className="mt-0.5 text-[11px] font-medium text-muted-foreground">
            Mitra Digital Anda
          </span>
        ) : null}
      </div>
    </div>
  );
}

interface KodeLokalMascotProps {
  mood: MascotMood;
  size?: number;
  className?: string;
  alt?: string;
}

export function KodeLokalMascot({
  mood,
  size = 84,
  className,
  alt,
}: KodeLokalMascotProps) {
  return (
    <img
      src={`/brand/mascot-${mood}.png`}
      alt={alt ?? MASCOT_LABELS[mood]}
      width={size}
      height={size}
      style={{ width: size, height: "auto" }}
      className={cn("object-contain select-none pointer-events-none", className)}
    />
  );
}
