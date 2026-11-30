import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Menggabungkan class Tailwind secara aman tanpa konflik utilitas.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Validasi hex color (#RGB atau #RRGGBB) untuk dynamic branding client app.
 */
export function normalizeAccentColor(color?: string | null): string {
  if (!color) return "#5BA8DC";
  const trimmed = color.trim();
  if (/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(trimmed)) {
    return trimmed;
  }
  return "#5BA8DC";
}

/**
 * Menghitung warna teks kontras (#ffffff atau #0f172a) di atas warna aksen.
 */
export function getContrastForeground(hexColor: string): string {
  const normalized = normalizeAccentColor(hexColor).replace("#", "");
  const full =
    normalized.length === 3
      ? normalized
          .split("")
          .map((c) => c + c)
          .join("")
      : normalized;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65 ? "#0f172a" : "#ffffff";
}
