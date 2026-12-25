import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../api/auth';
import { appConfig } from '../config';
import AuthLayout, { AuthFooter } from '../components/auth/AuthLayout';
import FormHeading from '../components/auth/FormHeading';
import Notice from '../components/auth/Notice';
import TextField from '../components/auth/TextField';
import Button from '../components/Button';
import { useResendCountdown } from '../hooks/useResendCountdown';

const RESEND_SECONDS = appConfig.resendCooldownSeconds;
const CODE_LENGTH = appConfig.emailCodeLength;
const CODE_PATTERN = new RegExp(`^[0-9]{${CODE_LENGTH}}$`);
const PASSWORD_MIN_LENGTH = appConfig.passwordMinLength;

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const emailFromQuery = searchParams.get('email') ?? '';
  const [email, setEmail] = useState(emailFromQuery);
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'code' | 'password'>('code');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const { secondsLeft, start: startCountdown } = useResendCountdown(RESEND_SECONDS);
  const [isResending, setIsResending] = useState(false);

  const handleVerifyCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!email.trim()) {
      setError('Masukkan email Anda terlebih dahulu.');
      return;
    }
    if (!CODE_PATTERN.test(code)) {
      setError(`Kode harus ${CODE_LENGTH} digit.`);
      return;
    }

    setIsLoading(true);
    try {
      await authApi.verifyResetCode(email.trim(), code);
      setStep('password');
      setMessage('Kode valid. Buat password baru Anda.');
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Kode tidak valid atau kedaluwarsa.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');

    const next: Record<string, string> = {};
    if (!newPassword) next.newPassword = 'Kolom ini wajib diisi.';
    else {
      const unmet: string[] = [];
      if (newPassword.length < PASSWORD_MIN_LENGTH) unmet.push(`minimal ${PASSWORD_MIN_LENGTH} karakter`);
      if (!/[a-zA-Z]/.test(newPassword)) unmet.push('mengandung huruf');
      if (!/[0-9]/.test(newPassword)) unmet.push('mengandung angka');
      if (unmet.length > 0) next.newPassword = `Syarat yang belum terpenuhi: ${unmet.join(', ')}.`;
    }
    if (!confirmPassword) next.confirmPassword = 'Kolom ini wajib diisi.';
    else if (newPassword !== confirmPassword) {
      next.confirmPassword = 'Konfirmasi password tidak sama.';
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setIsLoading(true);
    try {
      await authApi.resetPassword(email.trim(), code, newPassword);
      setMessage('Password berhasil diubah. Mengalihkan ke halaman masuk…');
      setTimeout(() => navigate('/login', { replace: true }), 1500);
    } catch (err: any) {
      if (!err.response) {
        setError('Tidak ada koneksi internet atau server bermasalah. Coba lagi.');
      } else if (err.code === 'ECONNABORTED') {
        setError('Permintaan melebihi batas waktu. Coba lagi.');
      } else {
        setError(err.response?.data?.error?.message || 'Gagal mengubah password. Kode mungkin kedaluwarsa.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      setError('Masukkan email Anda terlebih dahulu.');
      return;
    }
    if (secondsLeft > 0) return;

    setIsResending(true);
    setError('');
    setMessage('');
    try {
      await authApi.forgotPassword(email.trim());
      setMessage('Kode baru dikirim ke email Anda.');
      startCountdown();
    } catch {
      setError('Gagal mengirim ulang kode.');
    } finally {
      setIsResending(false);
    }
  };

  const countdown = `00:${String(secondsLeft).padStart(2, '0')}`;

  if (!emailFromQuery && !email) {
    return (
      <AuthLayout>
        <FormHeading title="Buat password baru" subtitle="Gunakan password yang berbeda dari sebelumnya." />
        <Notice tone="danger">Email tidak ditemukan. Minta kode baru dari halaman lupa password.</Notice>
        <Link
          to="/forgot-password"
          className="flex min-h-[48px] items-center justify-center rounded-control bg-primary-600 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-primary-600/90"
        >
          Minta kode reset
        </Link>
        <AuthFooter />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <FormHeading
        title="Buat password baru"
        subtitle="Masukkan kode yang dikirim ke email, lalu buat password baru."
      />

      {message && <Notice tone="success">{message}</Notice>}
      {error && <Notice tone="danger">{error}</Notice>}

      {step === 'code' ? (
        <form onSubmit={handleVerifyCode} className="space-y-6" noValidate>
          <TextField
            label="Email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="off"
            placeholder="siti.rahmawati@email.com"
          />

          <TextField
            label="Kode reset"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, '').slice(0, CODE_LENGTH))}
            autoComplete="one-time-code"
            placeholder="123456"
          />

          <p className="text-[13px] leading-5 text-neutral-500">
            Kode berlaku {appConfig.emailCodeTtlMinutes} menit dan hanya bisa dipakai sekali.
          </p>

          <Button type="submit" loading={isLoading}>
            Verifikasi kode
          </Button>

          <Button
            type="button"
            variant="secondary"
            onClick={handleResend}
            loading={isResending}
            disabled={secondsLeft > 0 || !email.trim()}
            className={`!border-neutral-500/25 !bg-white hover:!border-primary-600 hover:!bg-white hover:!ring-2 hover:!ring-primary-600/30 ${
              secondsLeft > 0 || !email.trim() ? 'text-neutral-500' : ''
            }`}
          >
            {secondsLeft > 0 ? `Kirim ulang dalam ${countdown}` : 'Kirim ulang kode'}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleReset} className="space-y-6" noValidate>
          <TextField
            label="Password baru"
            toggleable
            value={newPassword}
            onChange={(event) => {
              setNewPassword(event.target.value);
              setErrors((current) => {
                if (!current.newPassword) return current;
                const next = { ...current };
                delete next.newPassword;
                return next;
              });
            }}
            error={errors.newPassword}
            hint={`Minimal ${PASSWORD_MIN_LENGTH} karakter, ada huruf dan angka. Disarankan ${appConfig.passwordRecommendedLength} karakter atau lebih.`}
            autoComplete="new-password"
          />

          <TextField
            label="Konfirmasi password baru"
            toggleable
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              setErrors((current) => {
                if (!current.confirmPassword) return current;
                const next = { ...current };
                delete next.confirmPassword;
                return next;
              });
            }}
            error={errors.confirmPassword}
            autoComplete="new-password"
          />

          <div className="rounded-control bg-surface-50 p-4">
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold text-neutral-900">Sesi lama akan diakhiri</span>
            </div>
            <p className="mt-2 text-base leading-6 text-neutral-900/80">
              Setelah password diubah, Anda perlu masuk kembali di semua perangkat.
            </p>
          </div>

          <Button type="submit" loading={isLoading}>
            Simpan password baru
          </Button>
        </form>
      )}

      <Link
        to="/forgot-password"
        className="flex min-h-[48px] items-center justify-center rounded-control text-base font-semibold text-primary-600 transition-colors hover:bg-primary-600/5"
      >
        Kembali ke lupa password
      </Link>

      <AuthFooter />
    </AuthLayout>
  );
}
