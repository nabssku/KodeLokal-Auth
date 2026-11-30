import Link from "next/link";
import { KodeLokalMascot } from "@/components/brand/kodelokal-brand";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <KodeLokalMascot mood="huh" size={120} className="mb-4" />
      <p className="text-xs font-semibold uppercase tracking-widest text-[var(--brand-accent)]">
        Error 404
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">
        Halaman Tidak Ditemukan
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Tautan yang Anda buka tidak tersedia atau parameter otorisasi sudah
        tidak berlaku.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Link href="/sign-in">
          <Button>Halaman Masuk</Button>
        </Link>
        <Link href="/account">
          <Button variant="outline">Portal Akun</Button>
        </Link>
      </div>
    </div>
  );
}
