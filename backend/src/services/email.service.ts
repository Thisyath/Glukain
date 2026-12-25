import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';

/**
 * Pengiriman email lewat Brevo (HTTPS API) bila BREVO_API_KEY dan EMAIL_FROM diisi,
 * selain itu lewat SMTP (Nodemailer). Bila keduanya kosong, email tidak dikirim dan isinya dicetak
 * ke konsol server supaya alur verifikasi tetap bisa diuji di lokal.
 */
const useBrevo = Boolean(env.brevo.apiKey && env.brevo.from);
const enabled = useBrevo || Boolean(env.smtp.user && env.smtp.pass);

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
      // Harus lebih pendek dari timeout 10 detik di frontend.
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 8000,
      dnsTimeout: 5000,
    });
  }
  return transporter;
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

type Message = { to: string; subject: string; text: string; html: string };

async function sendViaBrevo({ to, subject, text, html }: Message): Promise<void> {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.brevo.apiKey, 'content-type': 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Glukain', email: env.brevo.from },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
    // Harus lebih pendek dari timeout 10 detik di frontend.
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`Brevo ${response.status}: ${await response.text()}`);
  }
}

/** Kegagalan kirim tidak boleh menggagalkan request; pengguna bisa minta kirim ulang. */
async function deliver(message: Message): Promise<{ sent: boolean }> {
  try {
    if (useBrevo) await sendViaBrevo(message);
    else await getTransporter().sendMail({ from: `"Glukain" <${env.smtp.user}>`, ...message });
    return { sent: true };
  } catch (error) {
    console.error('[EMAIL] Gagal mengirim email:', (error as Error).message);
    return { sent: false };
  }
}

export const emailService = {
  enabled,

  async sendVerification(to: string, name: string, code: string): Promise<{ sent: boolean }> {
    if (!enabled) {
      console.log(`[DEV] Email tidak dikirim (layanan email belum diatur). Tujuan: ${to}`);
      console.log(`[DEV] Verification code: ${code}`);
      return { sent: false };
    }

    return deliver({
      to,
      subject: 'Kode verifikasi email Glukain',
      text: `Halo ${name},\n\nKode verifikasi Anda: ${code}\n\nKode berlaku 10 menit dan hanya bisa dipakai sekali.`,
      html: layoutCode(`Halo ${name},`, 'Masukkan kode berikut untuk mengaktifkan akun Anda. Setelah itu Anda langsung masuk ke beranda.', code, '10 menit'),
    });
  },

  async sendPasswordReset(to: string, name: string, code: string): Promise<{ sent: boolean }> {
    if (!enabled) {
      console.log(`[DEV] Email tidak dikirim (layanan email belum diatur). Tujuan: ${to}`);
      console.log(`[DEV] Reset code: ${code}`);
      return { sent: false };
    }

    return deliver({
      to,
      subject: 'Kode atur ulang kata sandi Glukain',
      text: `Halo ${name},\n\nKode atur ulang kata sandi Anda: ${code}\n\nKode berlaku 10 menit dan hanya bisa dipakai sekali.`,
      html: layoutCode(`Halo ${name},`, 'Masukkan kode berikut untuk membuat kata sandi baru.', code, '10 menit'),
    });
  },
};
