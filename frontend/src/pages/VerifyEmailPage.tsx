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

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain || !local) return email;
  return `${local.charAt(0)}***@${domain}`;
}

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const emailFromQuery = searchParams.get('email') ?? '';
  const [email, setEmail] = useState(emailFromQuery);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { secondsLeft, start: startCountdown } = useResendCountdown(RESEND_SECONDS);
  const [isResending, setIsResending] = useState(false);

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!email.trim()) {
      setError('Kolom ini wajib diisi.');
      return;
    }
    if (!CODE_PATTERN.test(code)) {
      setError(`Kode harus ${CODE_LENGTH} digit.`);
      return;
    }

    setIsLoading(true);
    try {
      await authApi.verifyEmail(email.trim(), code);
      setSuccess('Email terverifikasi. Mengalihkan ke beranda…');
      setTimeout(() => navigate('/dashboard', { replace: true }), 1200);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Kode tidak valid atau kedaluwarsa.');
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
    setSuccess('');
    try {
      await authApi.resendVerification(email.trim());
      setSuccess(`Kode baru dikirim ke ${maskEmail(email.trim())}.`);
      startCountdown();
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Gagal mengirim ulang kode.');
    } finally {
      setIsResending(false);
    }
  };

  const countdown = `00:${String(secondsLeft).padStart(2, '0')}`;

  return (
    <AuthLayout>
      <FormHeading
        title="Verifikasi email"
        subtitle={`Masukkan kode ${CODE_LENGTH} digit yang dikirim ke email Anda.`}
      />

      <form onSubmit={handleVerify} className="space-y-6" noValidate>
        {error && <Notice tone="danger">{error}</Notice>}
        {success && <Notice tone="success">{success}</Notice>}

        <TextField
          label="Email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="off"
          placeholder="siti.rahmawati@email.com"
        />

        <TextField
          label="Kode verifikasi"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, '').slice(0, CODE_LENGTH))}
          autoComplete="one-time-code"
          placeholder="123456"
        />

        <p className="text-[13px] leading-5 text-neutral-500">
          Kode berlaku {appConfig.emailCodeTtlMinutes} menit dan hanya bisa dipakai sekali. Periksa folder spam bila email belum terlihat.
        </p>

        <Button type="submit" loading={isLoading}>
          Verifikasi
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

        <Link
          to="/register"
          className="flex min-h-[48px] items-center justify-center rounded-control text-base font-semibold text-primary-600 transition-colors hover:bg-primary-600/5"
        >
          Kembali untuk perbaiki email
        </Link>
      </form>

      <AuthFooter />
    </AuthLayout>
  );
}