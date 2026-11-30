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
