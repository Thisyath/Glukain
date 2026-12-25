import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth';
import AuthLayout, { AuthFooter } from '../components/auth/AuthLayout';
import FormHeading from '../components/auth/FormHeading';
import Notice from '../components/auth/Notice';
import TextField from '../components/auth/TextField';
import Button from '../components/Button';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNeedsVerification(false);

    let hasError = false;
    if (!email.trim()) {
      setEmailError('Kolom ini wajib diisi.');
      hasError = true;
    } else if (!/^\S+@\S+\.\S+$/.test(email)) {
      setEmailError('Format email tidak valid.');
      hasError = true;
    } else {
      setEmailError('');
    }
    if (!password) {
      setPasswordError('Kolom ini wajib diisi.');
      hasError = true;
    } else {
      setPasswordError('');
    }
    if (hasError) return;

    setIsLoading(true);

    try {
      await authApi.login({ email: email.trim(), password });
      navigate(from ?? '/dashboard', { replace: true });
    } catch (err: any) {
      const code = err.response?.data?.error?.code;
      if (code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true);
        setError('Akun Anda belum terverifikasi. Masukkan kode verifikasi yang dikirim ke email.');
      } else if (!err.response) {
        setError('Tidak ada koneksi internet atau server bermasalah. Coba lagi.');
      } else if (err.code === 'ECONNABORTED') {
        setError('Permintaan melebihi batas waktu. Coba lagi.');
      } else {
        setError(
          err.response?.data?.error?.message || 'Email atau password salah.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout>
      <FormHeading
        title="Selamat datang kembali"
        subtitle="Masuk untuk melanjutkan rutinitas sehat Anda."
      />

      <form onSubmit={handleSubmit} className="space-y-6" noValidate autoComplete="off">
        {error && (
          <Notice tone="danger">
            {error}
            {needsVerification && (
              <>
                {' '}
                <Link
                  to={`/verify-email?email=${encodeURIComponent(email.trim())}`}
                  className="font-semibold underline"
                >
                  Verifikasi sekarang
                </Link>
              </>
            )}
          </Notice>
        )}

        <TextField
          label="Email"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setEmailError('');
            setError('');
          }}
          error={emailError}
          autoComplete="off"
          placeholder="siti.rahmawati@email.com"
          required
        />

        <TextField
          label="Password"
          toggleable
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setPasswordError('');
            setError('');
          }}
          error={passwordError}
          autoComplete="off"
          required
        />

        <Link
          to="/forgot-password"
          className="inline-block text-base font-semibold text-primary-600 hover:underline"
        >
          Lupa password?
        </Link>

        <Button type="submit" icon="arrow-right" loading={isLoading}>
          Masuk
        </Button>

        <p className="text-center text-base text-neutral-900">
          Belum punya akun?{' '}
          <Link to="/register" className="font-semibold text-primary-600 hover:underline">
            Daftar
          </Link>
        </p>
      </form>

      <AuthFooter />
    </AuthLayout>
  );
}
