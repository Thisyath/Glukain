import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth';
import { appConfig } from '../config';
import AuthLayout, { AuthFooter } from '../components/auth/AuthLayout';
import FormHeading from '../components/auth/FormHeading';
import Notice from '../components/auth/Notice';
import TextField from '../components/auth/TextField';
import Button from '../components/Button';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!email.trim()) {
      setEmailError('Kolom ini wajib diisi.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setEmailError('Format email tidak valid.');
      return;
    }
    setEmailError('');
    setIsLoading(true);

    try {
      await authApi.forgotPassword(email.trim());
      navigate(`/reset-password?email=${encodeURIComponent(email.trim())}`, {
        state: { email: email.trim() },
      });
    } catch (err: any) {
      if (!err.response) {
        setError('Tidak ada koneksi internet atau server bermasalah. Coba lagi.');
      } else if (err.code === 'ECONNABORTED') {
        setError('Permintaan melebihi batas waktu. Coba lagi.');
      } else {
        setError('Terjadi kesalahan, coba lagi beberapa saat lagi.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout>
      <FormHeading
        title="Lupa password?"
        subtitle={`Masukkan email akun Anda. Kami akan mengirim kode ${appConfig.emailCodeLength} digit untuk memulihkan akun.`}
      />

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {message && (
          <Notice tone="success">{message}</Notice>
        )}
        {error && <Notice tone="danger">{error}</Notice>}

        <TextField
          label="Email"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setEmailError('');
          }}
          error={emailError}
          autoComplete="email"
          placeholder="siti.rahmawati@email.com"
        />

        <p className="text-[13px] leading-5 text-neutral-500">
          Kode reset sekali pakai berlaku {appConfig.emailCodeTtlMinutes} menit.
        </p>

        <Button type="submit" loading={isLoading}>
          Kirim kode reset
        </Button>

        <Link
          to="/login"
          className="flex min-h-[48px] items-center justify-center rounded-control text-base font-semibold text-primary-600 transition-colors hover:bg-primary-600/5"
        >
          Kembali ke masuk
        </Link>
      </form>

      <AuthFooter />
    </AuthLayout>
  );
}
