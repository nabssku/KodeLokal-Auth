"use client";

import * as React from "react";
import { ShieldCheck } from "lucide-react";
import {
  KodeLokalLogo,
  KodeLokalMascot,
  type MascotMood,
} from "@/components/brand/kodelokal-brand";
import { ThemeToggle } from "@/components/theme-toggle";
import type { ClientPublicConfig } from "@/lib/custom-fields";
import { getContrastForeground, normalizeAccentColor } from "@/lib/utils";

interface AuthShellProps {
  title: string;
  description?: string;
  client?: ClientPublicConfig | null;
  mascotMood?: MascotMood;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthShell({
  title,
  description,
  client,
  mascotMood = "hello",
  children,
  footer,
}: AuthShellProps) {
  const accentColor = normalizeAccentColor(client?.accentColor);
  const accentForeground = getContrastForeground(accentColor);

  const brandVars = {
    "--brand-accent": accentColor,
    "--brand-accent-foreground": accentForeground,
  } as React.CSSProperties;

  return (
    <div
      style={brandVars}
      className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-background px-4 py-8 sm:px-6"
    >
      {/* Subtle branded ambient glow & dot pattern */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-0 opacity-70 dark:opacity-50"
        style={{
          backgroundImage: `radial-gradient(600px circle at 50% 0%, color-mix(in srgb, ${accentColor} 16%, transparent), transparent 65%), radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--foreground) 5%, transparent) 1px, transparent 0)`,
          backgroundSize: "100% 100%, 24px 24px",
        }}
      />

      {/* Top utility bar */}
      <div className="relative z-10 mx-auto flex w-full max-w-md items-center justify-end">
        <ThemeToggle />
      </div>

      {/* Main Auth Card */}
      <main className="relative z-10 mx-auto my-6 w-full max-w-md">
        <div className="overflow-hidden rounded-2xl border border-border/90 bg-card shadow-[0_16px_48px_-16px_rgba(15,23,42,0.12),0_2px_8px_-2px_rgba(15,23,42,0.05)] dark:shadow-[0_16px_48px_-16px_rgba(0,0,0,0.55)]">
          {/* Dynamic accent top strip */}
          <div
            className="h-1.5 w-full"
            style={{
              background: `linear-gradient(90deg, ${accentColor}, color-mix(in srgb, ${accentColor} 72%, #EB6E1F))`,
            }}
          />

          <div className="p-6 sm:p-8">
            {/* Brand Header */}
            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                {client ? (
                  <div className="mb-3.5 flex items-center gap-3">
                    {client.logoUrl ? (
                      <img
                        src={client.logoUrl}
                        alt={`Logo ${client.name}`}
                        className="h-11 w-11 rounded-xl border border-border bg-background object-contain p-1.5 shadow-2xs"
                      />
                    ) : (
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold shadow-xs"
                        style={{
                          backgroundColor: accentColor,
                          color: accentForeground,
                        }}
                      >
                        {client.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-base font-bold text-foreground">
                        {client.name}
                      </p>
                      {client.tagline ? (
                        <p className="truncate text-xs text-muted-foreground">
                          {client.tagline}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div className="mb-4">
                    <KodeLokalLogo size="md" showTagline />
                  </div>
                )}

                <h1 className="text-xl font-bold tracking-tight text-foreground">
                  {title}
                </h1>
                {description ? (
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                ) : null}
              </div>

              <div className="shrink-0">
                <KodeLokalMascot mood={mascotMood} size={74} />
              </div>
            </div>

            {children}

            {footer ? (
              <div className="mt-6 border-t border-border/80 pt-5 text-center text-sm text-muted-foreground">
                {footer}
              </div>
            ) : null}
          </div>
        </div>

        {/* Footer SSO Trust Badge */}
        <div className="mt-5 flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/85 px-3.5 py-1.5 text-xs text-muted-foreground shadow-2xs backdrop-blur-sm">
            <img
              src="/brand/kodelokal-icon.png"
              alt="KodeLokal"
              className="h-4 w-4 object-contain"
            />
            <ShieldCheck className="h-3.5 w-3.5 text-[#4299D4]" />
            <span>
              Diamankan oleh{" "}
              <strong className="font-semibold text-foreground">
                KodeLokal SSO
              </strong>
            </span>
          </div>
        </div>
      </main>

      <div className="h-4" />
    </div>
  );
}
