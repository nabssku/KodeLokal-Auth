"use client";

import * as React from "react";
import Link from "next/link";
import { KodeLokalMascot } from "@/components/brand/kodelokal-brand";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <KodeLokalMascot mood="huh" size={120} className="mb-4" />
      <h1 className="text-2xl font-bold tracking-tight">
        Terjadi Kesalahan Sistem
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        {error.message ||
          "Maaf, permintaan Anda tidak dapat diproses saat ini."}
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button onClick={reset}>Coba Lagi</Button>
        <Link href="/sign-in">
          <Button variant="outline">Halaman Masuk</Button>
        </Link>
      </div>
    </div>
  );
}
