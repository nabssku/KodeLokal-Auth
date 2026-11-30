import { Resend } from "resend";

const resendApiKey = process.env.RESEND_API_KEY;
const emailFrom =
  process.env.EMAIL_FROM || "KodeLokal Auth <no-reply@kodelokal.store>";

const resend = resendApiKey ? new Resend(resendApiKey) : null;

function buildEmailLayout({
  heading,
  intro,
  ctaLabel,
  ctaUrl,
  footerNote,
}: {
  heading: string;
  intro: string;
  ctaLabel: string;
  ctaUrl: string;
  footerNote: string;
}) {
  return `
  <!doctype html>
  <html lang="id">
    <body style="margin:0;padding:0;background:#fafafa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#09090b;">
      <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e4e4e7;border-radius:14px;padding:32px;">
              <tr>
                <td>
                  <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;margin-bottom:20px;">
                    <span style="color:#5BA8DC;">kode</span><span style="color:#EB6E1F;">lokal</span>
                    <span style="font-size:12px;font-weight:600;color:#71717a;margin-left:8px;">SSO</span>
                  </div>
                  <h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#09090b;">${heading}</h1>
                  <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#52525b;">${intro}</p>
                  <a href="${ctaUrl}" style="display:inline-block;background:#5BA8DC;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 22px;border-radius:10px;">
                    ${ctaLabel}
                  </a>
                  <p style="margin:24px 0 0;font-size:12px;line-height:1.6;color:#71717a;">
                    Atau salin tautan ini ke browser Anda:<br/>
                    <span style="word-break:break-all;color:#5BA8DC;">${ctaUrl}</span>
                  </p>
                  <hr style="border:none;border-top:1px solid #e4e4e7;margin:24px 0;"/>
                  <p style="margin:0;font-size:12px;color:#71717a;">${footerNote}</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
  </html>`;
}

export async function sendVerificationEmail({
  to,
  name,
  url,
}: {
  to: string;
  name?: string | null;
  url: string;
}) {
  if (!resend) {
    console.info(
      `[KodeLokal-Auth DEV EMAIL] Verifikasi Email untuk ${to}: ${url}`,
    );
    return;
  }

  await resend.emails.send({
    from: emailFrom,
    to,
    subject: "Verifikasi Alamat Email — KodeLokal Auth",
    html: buildEmailLayout({
      heading: `Halo ${name || "Pengguna"}, verifikasi email Anda`,
      intro:
        "Klik tombol di bawah ini untuk memverifikasi alamat email akun KodeLokal SSO Anda agar dapat mengakses seluruh aplikasi terhubung.",
      ctaLabel: "Verifikasi Email Sekarang",
      ctaUrl: url,
      footerNote:
        "Jika Anda tidak merasa mendaftar di KodeLokal Auth, abaikan email ini.",
    }),
  });
}

export async function sendResetPasswordEmail({
  to,
  name,
  url,
}: {
  to: string;
  name?: string | null;
  url: string;
}) {
  if (!resend) {
    console.info(
      `[KodeLokal-Auth DEV EMAIL] Reset Password untuk ${to}: ${url}`,
    );
    return;
  }

  await resend.emails.send({
    from: emailFrom,
    to,
    subject: "Atur Ulang Kata Sandi — KodeLokal Auth",
    html: buildEmailLayout({
      heading: "Permintaan Reset Kata Sandi",
      intro: `Kami menerima permintaan untuk mengatur ulang kata sandi akun KodeLokal SSO milik ${name || to}. Klik tombol di bawah ini untuk membuat kata sandi baru.`,
      ctaLabel: "Atur Ulang Kata Sandi",
      ctaUrl: url,
      footerNote:
        "Tautan ini hanya berlaku sementara. Jika Anda tidak meminta reset kata sandi, akun Anda tetap aman dan Anda dapat mengabaikan email ini.",
    }),
  });
}

export async function sendOtpEmail({
  to,
  otp,
  type,
}: {
  to: string;
  otp: string;
  type: "sign-in" | "email-verification" | "forget-password" | "change-email" | "two-factor";
}) {
  const meta: Record<
    typeof type,
    { subject: string; heading: string; intro: string }
  > = {
    "sign-in": {
      subject: `${otp} adalah kode masuk KodeLokal Auth Anda`,
      heading: "Kode Masuk Sekali Pakai (OTP)",
      intro:
        "Gunakan kode 6 digit di bawah ini untuk masuk ke akun KodeLokal SSO Anda tanpa kata sandi. Kode berlaku selama 5 menit.",
    },
    "email-verification": {
      subject: `${otp} adalah kode verifikasi email KodeLokal Auth`,
      heading: "Kode Verifikasi Email",
      intro:
        "Masukkan kode 6 digit di bawah ini untuk memverifikasi alamat email Anda. Kode berlaku selama 5 menit.",
    },
    "forget-password": {
      subject: `${otp} adalah kode reset kata sandi KodeLokal Auth`,
      heading: "Kode Reset Kata Sandi",
      intro:
        "Masukkan kode 6 digit di bawah ini untuk mengatur ulang kata sandi Anda. Kode berlaku selama 5 menit.",
    },
    "change-email": {
      subject: `${otp} adalah kode konfirmasi perubahan email`,
      heading: "Konfirmasi Perubahan Email",
      intro:
        "Masukkan kode 6 digit di bawah ini untuk mengonfirmasi perubahan alamat email Anda. Kode berlaku selama 5 menit.",
    },
    "two-factor": {
      subject: `${otp} adalah kode verifikasi 2FA KodeLokal Auth`,
      heading: "Kode Verifikasi Dua Langkah (2FA)",
      intro:
        "Masukkan kode 6 digit di bawah ini untuk menyelesaikan proses masuk ke akun Anda. Kode berlaku selama 5 menit.",
    },
  };

  const info = meta[type];

  if (!resend) {
    console.info(`[KodeLokal-Auth DEV OTP] (${type}) untuk ${to}: ${otp}`);
    return;
  }

  const html = `
  <!doctype html>
  <html lang="id">
    <body style="margin:0;padding:0;background:#f5f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
      <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;">
              <tr>
                <td>
                  <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;margin-bottom:20px;">
                    <span style="color:#4299D4;">kode</span><span style="color:#EB6E1F;">lokal</span>
                    <span style="font-size:12px;font-weight:600;color:#64748b;margin-left:8px;">SSO</span>
                  </div>
                  <h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#0f172a;">${info.heading}</h1>
                  <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#475569;">${info.intro}</p>
                  <div style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:12px;padding:18px;text-align:center;margin-bottom:24px;">
                    <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:32px;font-weight:800;letter-spacing:0.28em;color:#0f172a;">${otp}</span>
                  </div>
                  <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;"/>
                  <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
                    Jangan pernah membagikan kode ini kepada siapa pun. Jika Anda tidak meminta kode ini, Anda dapat mengabaikan email ini dengan aman.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
  </html>`;

  await resend.emails.send({
    from: emailFrom,
    to,
    subject: info.subject,
    html,
  });
}

export type SecurityAlertEvent =
  | "new_login"
  | "password_changed"
  | "app_connected"
  | "two_factor_enabled"
  | "two_factor_disabled";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendSecurityAlertEmail({
  to,
  name,
  event,
  details = [],
}: {
  to: string;
  name?: string | null;
  event: SecurityAlertEvent;
  details?: Array<{ label: string; value: string }>;
}) {
  const baseUrl =
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://auth.kodelokal.store";
  const accountUrl = `${baseUrl.replace(/\/$/, "")}/account`;

  const copy: Record<
    SecurityAlertEvent,
    { subject: string; heading: string; intro: string }
  > = {
    new_login: {
      subject: "Login baru terdeteksi — KodeLokal Auth",
      heading: "Aktivitas Masuk Baru Terdeteksi",
      intro: `Halo ${escapeHtml(name || to)}, kami mendeteksi login baru ke akun KodeLokal SSO Anda dari perangkat atau lokasi yang berbeda.`,
    },
    password_changed: {
      subject: "Kata sandi akun Anda telah diubah — KodeLokal Auth",
      heading: "Kata Sandi Berhasil Diubah",
      intro: `Halo ${escapeHtml(name || to)}, kata sandi akun KodeLokal SSO Anda baru saja diperbarui.`,
    },
    app_connected: {
      subject: "Aplikasi baru terhubung ke akun Anda — KodeLokal Auth",
      heading: "Otorisasi Aplikasi Baru",
      intro: `Halo ${escapeHtml(name || to)}, akun KodeLokal SSO Anda baru saja dihubungkan ke sebuah aplikasi klien baru.`,
    },
    two_factor_enabled: {
      subject: "Autentikasi 2 Langkah (2FA) Diaktifkan — KodeLokal Auth",
      heading: "Keamanan 2FA Aktif",
      intro: `Halo ${escapeHtml(name || to)}, autentikasi dua langkah (Authenticator App) telah diaktifkan pada akun KodeLokal SSO Anda.`,
    },
    two_factor_disabled: {
      subject: "Autentikasi 2 Langkah (2FA) Dinonaktifkan — KodeLokal Auth",
      heading: "Keamanan 2FA Dinonaktifkan",
      intro: `Halo ${escapeHtml(name || to)}, autentikasi dua langkah baru saja dinonaktifkan pada akun KodeLokal SSO Anda.`,
    },
  };

  const info = copy[event];

  if (!resend) {
    console.info(
      `[KodeLokal-Auth DEV SECURITY ALERT] (${event}) untuk ${to}:`,
      details,
    );
    return;
  }

  const rowsHtml = details
    .map(
      (d) =>
        `<tr><td style="padding:6px 0;font-size:12px;color:#64748b;width:130px;vertical-align:top;">${escapeHtml(d.label)}</td><td style="padding:6px 0;font-size:13px;font-weight:600;color:#0f172a;">${escapeHtml(d.value)}</td></tr>`,
    )
    .join("");

  const html = `
  <!doctype html>
  <html lang="id">
    <body style="margin:0;padding:0;background:#f5f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
      <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;">
              <tr>
                <td>
                  <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;margin-bottom:20px;">
                    <span style="color:#4299D4;">kode</span><span style="color:#EB6E1F;">lokal</span>
                    <span style="font-size:12px;font-weight:600;color:#64748b;margin-left:8px;">Keamanan SSO</span>
                  </div>
                  <h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#0f172a;">${info.heading}</h1>
                  <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">${info.intro}</p>
                  ${
                    rowsHtml
                      ? `<table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 16px;margin-bottom:22px;">${rowsHtml}</table>`
                      : ""
                  }
                  <a href="${accountUrl}" style="display:inline-block;background:#4299D4;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:11px 20px;border-radius:10px;">
                    Tinjau Keamanan Akun
                  </a>
                  <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;"/>
                  <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
                    Jika ini memang Anda, tidak ada tindakan yang diperlukan. Jika Anda tidak mengenali aktivitas ini, segera ganti kata sandi dan cabut sesi aktif di Portal Akun.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
  </html>`;

  try {
    await resend.emails.send({
      from: emailFrom,
      to,
      subject: info.subject,
      html,
    });
  } catch (err) {
    console.error(
      `[KodeLokal-Auth] Gagal mengirim email notifikasi keamanan (${event}):`,
      err,
    );
  }
}
