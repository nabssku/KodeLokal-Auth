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
      className="relative flex min-h-screen flex-col justify-between bg-background px-4 py-8 sm:px-6"
    >
      {/* Top utility bar */}
      <div className="mx-auto flex w-full max-w-md items-center justify-end">
        <ThemeToggle />
      </div>

      {/* Main Auth Card */}
      <main className="mx-auto my-6 w-full max-w-md">
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          {/* Dynamic accent top strip */}
          <div
            className="h-1.5 w-full"
            style={{ backgroundColor: accentColor }}
          />

          <div className="p-6 sm:p-8">
            {/* Brand Header */}
            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                {client ? (
                  <div className="mb-3 flex items-center gap-3">
                    {client.logoUrl ? (
                      <img
                        src={client.logoUrl}
                        alt={`Logo ${client.name}`}
                        className="h-10 w-10 rounded-xl border border-border bg-background object-contain p-1"
                      />
                    ) : (
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold shadow-2xs"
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
                  <p className="mt-1 text-sm text-muted-foreground">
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
              <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">
                {footer}
              </div>
            ) : null}
          </div>
        </div>

        {/* Footer SSO Trust Badge */}
        <div className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <img
            src="/brand/kodelokal-icon.png"
            alt="KodeLokal"
            className="h-4 w-4 object-contain"
          />
          <ShieldCheck className="h-3.5 w-3.5 text-[#5BA8DC]" />
          <span>
            Diamankan oleh{" "}
            <strong className="font-semibold text-foreground">
              KodeLokal SSO
            </strong>{" "}
            (OAuth 2.1 / OIDC)
          </span>
        </div>
      </main>

      <div className="h-4" />
    </div>
  );
}
