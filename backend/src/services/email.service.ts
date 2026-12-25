import { env } from '../config/env';

/**
 * Pengiriman email lewat Brevo API (HTTPS), dipakai bila BREVO_API_KEY dan EMAIL_FROM
 * diisi. Bila kosong (mis. pengembangan lokal), email tidak dikirim dan kodenya dicetak
 * ke log server supaya alur verifikasi tetap bisa diuji.
 */
const enabled = Boolean(env.brevo.apiKey && env.brevo.from);

const BREVO_API_URL = env.brevo.apiUrl;
/** Batas waktu kirim Brevo (ms) — harus tetap lebih pendek dari timeout frontend. */
const BREVO_TIMEOUT_MS = env.brevo.timeoutMs;
/** Masa berlaku bawaan kode email (menit), sama dengan alur verifikasi/reset pengguna. */
const CODE_TTL_MINUTES = env.auth.emailCodeTtlMinutes;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function privacyPolicyUrl(): string {
  return `${env.frontendOrigin.replace(/\/+$/, '')}/privacy`;
}

/**
 * Kontak dukungan di footer email. Pakai SUPPORT_EMAIL bila diisi; bila kosong tampil
 * kalimat umum (tanpa mengarang alamat email).
 */
function supportContactHtml(): string {
  if (!env.support.email) return 'Butuh bantuan? Hubungi tim dukungan Glukain melalui aplikasi.';
  const email = escapeHtml(env.support.email);
  return `Butuh bantuan? Hubungi <a href="mailto:${email}" style="color:#4338CA;text-decoration:underline;">${email}</a>.`;
}

function supportContactText(): string {
  if (!env.support.email) return 'Butuh bantuan? Hubungi tim dukungan Glukain melalui aplikasi.';
  return `Butuh bantuan? Hubungi ${env.support.email}`;
}

type Message = { to: string; subject: string; text: string; html: string };
type CodeEmailKind = 'verify' | 'reset';

/**
 * Template email kode (verifikasi / atur ulang kata sandi).
 * - Hanya menyebut alasan email, kode, masa berlaku, peringatan keamanan, dan footer.
 * - Tidak menyebut kondisi kesehatan atau data medis apa pun.
 * - Tanpa gambar eksternal, lampiran, maupun pelacakan; layout tabel + gaya inline.
 */
function buildCodeEmail(
  kind: CodeEmailKind,
  to: string,
  name: string,
  code: string,
  validityMinutes: number
): Message {
  const minutes = validityMinutes;
  const copy =
    kind === 'verify'
      ? {
          subject: 'Kode verifikasi email Glukain',
          title: 'Verifikasi email Anda',
          codeLabel: 'Kode verifikasi',
          preheader: `Kode verifikasi akun Glukain berlaku ${minutes} menit. Jangan bagikan kepada siapa pun.`,
          reason:
            'Anda menerima email ini karena alamat ini dipakai untuk mendaftar akun Glukain. Kami perlu memastikan alamat email ini benar milik Anda.',
          instruction: 'Masukkan kode berikut di halaman verifikasi Glukain untuk mengaktifkan akun Anda:',
          validity: `Kode berlaku ${minutes} menit dan hanya bisa dipakai sekali. Bila kode sudah kedaluwarsa, minta kode baru dari halaman verifikasi.`,
          ignore:
            'Bila Anda tidak merasa mendaftar di Glukain, abaikan email ini. Tanpa kode ini, akun tidak akan aktif.',
        }
      : {
          subject: 'Kode atur ulang kata sandi Glukain',
          title: 'Atur ulang kata sandi',
          codeLabel: 'Kode atur ulang kata sandi',
          preheader: `Kode atur ulang kata sandi Glukain berlaku ${minutes} menit. Jangan bagikan kepada siapa pun.`,
          reason:
            'Anda menerima email ini karena ada permintaan untuk mengatur ulang kata sandi akun Glukain yang terdaftar dengan alamat email ini.',
          instruction: 'Masukkan kode berikut di halaman atur ulang kata sandi untuk membuat kata sandi baru:',
          validity: `Kode berlaku ${minutes} menit dan hanya bisa dipakai sekali. Setelah kata sandi diubah, semua sesi login di perangkat Anda akan diakhiri.`,
          ignore:
            'Bila Anda tidak merasa meminta atur ulang kata sandi, abaikan email ini. Kata sandi Anda tidak akan berubah.',
        };

  const securityWarning =
    'Jangan bagikan kode ini kepada siapa pun. Tim Glukain tidak pernah meminta kode verifikasi maupun kata sandi Anda melalui email, telepon, atau pesan.';

  const privacyUrl = privacyPolicyUrl();
  const safeCode = escapeHtml(code);
  const safePrivacyUrl = escapeHtml(privacyUrl);

  const html = `<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${copy.subject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F3F5FC;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(copy.preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F3F5FC;">
      <tr>
        <td align="center" style="padding:24px 12px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#FFFFFF;border-radius:16px;">
            <tr>
              <td style="padding:32px 32px 8px;font-family:Arial,Helvetica,sans-serif;font-size:20px;font-weight:800;color:#4338CA;">glukain</td>
            </tr>
            <tr>
              <td style="padding:0 32px 16px;font-family:Arial,Helvetica,sans-serif;font-size:20px;font-weight:700;color:#1E1B4B;">${copy.title}</td>
            </tr>
            <tr>
              <td style="padding:0 32px 20px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:24px;color:#334155;">
                <p style="margin:0 0 12px;">Halo ${escapeHtml(name)},</p>
                <p style="margin:0 0 12px;">${copy.reason}</p>
                <p style="margin:0;">${copy.instruction}</p>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:0 32px 20px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center">
                  <tr>
                    <td align="center" style="background-color:#EEF2FF;border-radius:12px;padding:16px 28px;font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#4338CA;">${safeCode}</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 32px 20px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;color:#475569;">${copy.validity}</td>
            </tr>
            <tr>
              <td style="padding:0 32px 24px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="background-color:#FEF3C7;border-radius:12px;padding:14px 16px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#78350F;">
                      <strong style="display:block;margin-bottom:4px;color:#78350F;">Peringatan keamanan</strong>
                      ${securityWarning}<br />
                      ${copy.ignore}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px 24px;border-top:1px solid #E2E8F0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:20px;color:#64748B;">
                <p style="margin:0 0 6px;"><strong style="color:#1E1B4B;">Glukain</strong></p>
                <p style="margin:0 0 6px;">Kebijakan privasi: <a href="${safePrivacyUrl}" style="color:#4338CA;text-decoration:underline;">${safePrivacyUrl}</a></p>
                <p style="margin:0 0 6px;">${supportContactHtml()}</p>
                <p style="margin:0;">Email ini dikirim otomatis oleh sistem Glukain. Mohon tidak membalas email ini.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `Halo ${name},`,
    '',
    copy.reason,
    '',
    copy.instruction,
    '',
    `${copy.codeLabel}: ${code}`,
    '',
    copy.validity,
    '',
    'PERINGATAN KEAMANAN',
    `- ${securityWarning}`,
    `- ${copy.ignore}`,
    '',
    '—',
    'Glukain',
    `Kebijakan privasi: ${privacyUrl}`,
    supportContactText(),
    'Email ini dikirim otomatis oleh sistem Glukain. Mohon tidak membalas email ini.',
  ].join('\n');

  return { to, subject: copy.subject, text, html };
}

async function sendViaBrevo({ to, subject, text, html }: Message): Promise<void> {
  const response = await fetch(BREVO_API_URL, {
    method: 'POST',
    headers: {
      'api-key': env.brevo.apiKey,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'Glukain', email: env.brevo.from },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
    // Harus tetap lebih pendek dari timeout frontend (VITE_API_TIMEOUT_MS).
    signal: AbortSignal.timeout(BREVO_TIMEOUT_MS),
  });

  if (!response.ok) {
    // Body error Brevo (mis. 401 API key salah, 400 pengirim belum diverifikasi) tidak
    // memuat API key; dipotong agar log tetap ringkas dan aman.
    const body = (await response.text().catch(() => '')).slice(0, 500);
    throw new Error(`Brevo ${response.status}: ${body || '(tanpa body error)'}`);
  }
}

/** Kegagalan kirim tidak boleh menggagalkan request; pengguna bisa minta kirim ulang. */
async function deliver(message: Message): Promise<{ sent: boolean }> {
  try {
    await sendViaBrevo(message);
    return { sent: true };
  } catch (error) {
    const err = error as Error;
    const isTimeout = err.name === 'TimeoutError' || err.name === 'AbortError';
    // Pesan hanya berisi status + body error Brevo (atau pesan jaringan); API key tidak pernah dicatat.
    console.error(
      '[EMAIL] Gagal mengirim email:',
      isTimeout ? 'waktu habis saat menghubungi layanan email' : err.message
    );
    return { sent: false };
  }
}

export const emailService = {
  enabled,

  async sendVerification(
    to: string,
    name: string,
    code: string,
    validityMinutes = CODE_TTL_MINUTES
  ): Promise<{ sent: boolean }> {
    if (!enabled) {
      console.log(`[DEV] Email tidak dikirim (layanan email belum diatur). Tujuan: ${to}`);
      console.log(`[DEV] Verification code: ${code}`);
      return { sent: false };
    }

    return deliver(buildCodeEmail('verify', to, name, code, validityMinutes));
  },

  async sendPasswordReset(
    to: string,
    name: string,
    code: string,
    validityMinutes = CODE_TTL_MINUTES
  ): Promise<{ sent: boolean }> {
    if (!enabled) {
      console.log(`[DEV] Email tidak dikirim (layanan email belum diatur). Tujuan: ${to}`);
      console.log(`[DEV] Reset code: ${code}`);
      return { sent: false };
    }

    return deliver(buildCodeEmail('reset', to, name, code, validityMinutes));
  },
};
