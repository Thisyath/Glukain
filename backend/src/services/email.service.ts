import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';

/**
 * Pengiriman email lewat SMTP (Nodemailer).
 * Bila SMTP_USER/SMTP_PASS kosong, email tidak dikirim dan isinya dicetak
 * ke konsol server supaya alur verifikasi tetap bisa diuji di lokal.
 */
const enabled = Boolean(env.smtp.user && env.smtp.pass);

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
    });
  }
  return transporter;
}

function layout(title: string, body: string, buttonText: string, link: string): string {
  return `<!doctype html>
<html lang="id">
  <body style="margin:0;padding:24px;background:#F3F5FC;font-family:Arial,Helvetica,sans-serif;color:#1E1B4B">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FFFFFF;border-radius:16px;padding:32px">
            <tr>
              <td style="font-size:20px;font-weight:800;color:#4338CA;padding-bottom:16px">glukain</td>
            </tr>
            <tr>
              <td style="font-size:20px;font-weight:700;padding-bottom:12px">${title}</td>
            </tr>
            <tr>
              <td style="font-size:15px;line-height:24px;color:#475569;padding-bottom:24px">${body}</td>
            </tr>
            <tr>
              <td style="padding-bottom:24px">
                <a href="${link}" style="display:inline-block;background:#4338CA;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:14px 24px;border-radius:12px">${buttonText}</a>
              </td>
            </tr>
            <tr>
              <td style="font-size:13px;line-height:20px;color:#64748B">
                Bila tombol tidak berfungsi, buka tautan ini:<br />
                <a href="${link}" style="color:#4338CA;word-break:break-all">${link}</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function layoutCode(title: string, body: string, code: string, validity: string): string {
  return `<!doctype html>
<html lang="id">
  <body style="margin:0;padding:24px;background:#F3F5FC;font-family:Arial,Helvetica,sans-serif;color:#1E1B4B">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FFFFFF;border-radius:16px;padding:32px">
            <tr>
              <td style="font-size:20px;font-weight:800;color:#4338CA;padding-bottom:16px">glukain</td>
            </tr>
            <tr>
              <td style="font-size:20px;font-weight:700;padding-bottom:12px">${title}</td>
            </tr>
            <tr>
              <td style="font-size:15px;line-height:24px;color:#475569;padding-bottom:24px">${body}</td>
            </tr>
            <tr>
              <td style="padding-bottom:24px;text-align:center">
                <div style="display:inline-block;font-size:32px;font-weight:800;letter-spacing:8px;color:#4338CA;background:#EEF2FF;padding:16px 24px;border-radius:12px">${code}</div>
              </td>
            </tr>
            <tr>
              <td style="font-size:13px;line-height:20px;color:#64748B">
                Kode berlaku ${validity} dan hanya bisa dipakai sekali. Jangan bagikan kode ini kepada siapa pun.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export const emailService = {
  enabled,

  async sendVerification(to: string, name: string, code: string): Promise<{ sent: boolean }> {
    if (!enabled) {
      console.log(`[DEV] Email tidak dikirim (SMTP kosong). Tujuan: ${to}`);
      console.log(`[DEV] Verification code: ${code}`);
      return { sent: false };
    }

    await getTransporter().sendMail({
      from: `"Glukain" <${env.smtp.user}>`,
      to,
      subject: 'Kode verifikasi email Glukain',
      text: `Halo ${name},\n\nKode verifikasi Anda: ${code}\n\nKode berlaku 10 menit dan hanya bisa dipakai sekali.`,
      html: layoutCode(`Halo ${name},`, 'Masukkan kode berikut untuk mengaktifkan akun Anda. Setelah itu Anda langsung masuk ke beranda.', code, '10 menit'),
    });

    return { sent: true };
  },

  async sendPasswordReset(to: string, name: string, code: string): Promise<{ sent: boolean }> {
    if (!enabled) {
      console.log(`[DEV] Email tidak dikirim (SMTP kosong). Tujuan: ${to}`);
      console.log(`[DEV] Reset code: ${code}`);
      return { sent: false };
    }

    await getTransporter().sendMail({
      from: `"Glukain" <${env.smtp.user}>`,
      to,
      subject: 'Kode atur ulang kata sandi Glukain',
      text: `Halo ${name},\n\nKode atur ulang kata sandi Anda: ${code}\n\nKode berlaku 10 menit dan hanya bisa dipakai sekali.`,
      html: layoutCode(`Halo ${name},`, 'Masukkan kode berikut untuk membuat kata sandi baru.', code, '10 menit'),
    });

    return { sent: true };
  },
};
