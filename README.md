# KodeLokal-Auth — Centralized SSO & OIDC Provider

Layanan Single Sign-On (SSO) terpusat berbasis **OAuth 2.1 / OpenID Connect (OIDC) + PKCE**, dibangun dengan **Next.js (App Router)**, **Better Auth (`@better-auth/oauth-provider`)**, **Drizzle ORM**, dan **Neon PostgreSQL** — siap di-deploy ke **Vercel**.

## Fitur Utama

- **OAuth 2.1 & OpenID Connect (OIDC + PKCE)** — Aman digunakan lintas domain berbeda (`*.vercel.app`, domain kustom, Next.js, SPA React/Vite, Laravel, dll.) dengan endpoint `/.well-known/openid-configuration` & JWKS.
- **Google & GitHub OAuth + Form Pendaftaran Dinamis per Aplikasi** — Login sosial lewat Google atau GitHub (provider aktif otomatis bila env-nya diisi). Setiap aplikasi klien bisa mengatur field pendaftaran tambahan (`No. HP`, `Instansi`, `Dropdown`, dll.). Pendaftar via akun sosial otomatis diarahkan ke halaman **Complete Profile** sebelum masuk ke aplikasi tujuan.
- **Dynamic Branding per Client App** — Logo, tagline, warna aksen, dan maskot KodeLokal menyesuaikan aplikasi asal secara otomatis.
- **Per-App RBAC** — Satu user dapat memiliki role berbeda di tiap aplikasi (`app_role` & `app_profile` langsung dikirim dalam `id_token` dan `/userinfo`).
- **Admin Dashboard (`/admin`) & User Account Portal (`/account`)** — Kelola aplikasi klien, Form Builder visual, role pengguna, sesi aktif, dan izin aplikasi terhubung.

---

## Panduan Setup Lokal

### 1. Instal Dependensi & Salin Environment Variables

```bash
npm install
cp .env.example .env.local
```

Isi `.env.local`:

- `DATABASE_URL`: Connection string **Neon PostgreSQL** (gunakan pooled URL untuk Vercel).
- `BETTER_AUTH_SECRET`: String acak minimal 32 karakter (`openssl rand -base64 32`).
- `BETTER_AUTH_URL` & `NEXT_PUBLIC_APP_URL`: `http://localhost:3000` (untuk lokal).
- `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`: Dari Google Cloud Console.
  - Tambahkan **Authorized redirect URI**: `http://localhost:3000/api/auth/callback/google`
- `GITHUB_CLIENT_ID` & `GITHUB_CLIENT_SECRET`: Dari GitHub OAuth App (Settings > Developer settings > OAuth Apps).
  - Tambahkan **Authorization callback URL**: `http://localhost:3000/api/auth/callback/github`
  - Kedua provider bersifat opsional dan independen: isi env-nya untuk mengaktifkan. Google tetap jalan walau GitHub kosong, dan sebaliknya.
- `RESEND_API_KEY` & `EMAIL_FROM`: Opsional saat lokal (tautan verifikasi & reset password otomatis tampil di console terminal jika kosong).
- `SUPER_ADMIN_EMAIL`: Email yang otomatis menjadi Super Admin SSO saat mendaftar.

### 2. Push Skema Database ke Neon

```bash
npm run db:push
```

### 3. Jalankan Server Pengembangan

```bash
npm run dev
```

Buka `http://localhost:3000`, daftar menggunakan email yang Anda set di `SUPER_ADMIN_EMAIL`, lalu buka `/admin`.

---

## Panduan Deploy ke Vercel

1. Hubungkan repository ke **Vercel**.
2. Tambahkan seluruh variabel pada `.env.example` ke **Vercel Environment Variables** (ubah `BETTER_AUTH_URL` dan `NEXT_PUBLIC_APP_URL` ke domain Vercel Anda, misalnya `https://auth.kodelokal.id`, dan set `REQUIRE_EMAIL_VERIFICATION="true"` jika memakai Resend).
3. Di **Google Cloud Console**, tambahkan Authorized redirect URI produksi:
   `https://auth.kodelokal.id/api/auth/callback/google`
   (dan di **GitHub OAuth App**, set Authorization callback URL ke
   `https://auth.kodelokal.id/api/auth/callback/github` bila memakai login GitHub)
4. Jalankan migrasi tabel ke database Neon produksi (`DATABASE_URL="..." npm run db:push`) lalu deploy!

---

## Menghubungkan Web App Lain

1. Buka `/admin/apps`, klik **Tambah Aplikasi Baru**, isi Redirect URI aplikasi klien Anda (mis. `https://app-lain.vercel.app/api/auth/callback/kodelokal`).
2. Salin `client_id` dan `client_secret` (atau pilih **Public Client PKCE** untuk SPA).
3. Atur **Branding**, **Form Builder**, dan **Roles** di halaman detail aplikasi.
4. Gunakan snippet copy-paste di tab **Panduan Integrasi** (tersedia contoh untuk Next.js Auth.js v5, Better Auth Generic OAuth, dan SPA PKCE).
