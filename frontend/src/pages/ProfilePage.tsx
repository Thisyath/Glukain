import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi, type Profile } from '../api/auth';
import { appConfig } from '../config';
import PageHeading from '../components/PageHeading';
import ConfirmDialog from '../components/ConfirmDialog';
import InfoAlert from '../components/InfoAlert';
import Button from '../components/Button';
import { Icon } from '../components/icons';
import { formatDate } from '../lib/format';

const TIMEZONES: Array<{ value: string; label: string }> = [
  { value: 'Asia/Jakarta', label: 'WIB — Jakarta, Bandung, Surabaya' },
  { value: 'Asia/Makassar', label: 'WITA — Makassar, Denpasar, Balikpapan' },
  { value: 'Asia/Jayapura', label: 'WIT — Jayapura, Ambon' },
];

export default function ProfilePage() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [timezone, setTimezone] = useState('Asia/Jakarta');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    let active = true;

    authApi
      .getProfile()
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setName(data.name);
        setTimezone(data.timezone || 'Asia/Jakarta');
      })
      .catch(() => {
        if (active) setError('Profil tidak dapat dimuat. Coba muat ulang halaman ini.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setProfileError('');
    setProfileMessage('');

    if (!name.trim()) {
      setProfileError('Nama tidak boleh kosong.');
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await authApi.updateProfile({ name, timezone });
      setProfile(updated);
      setProfileMessage('Perubahan disimpan.');
    } catch (err: any) {
      setProfileError(
        err?.response?.data?.error?.message ?? 'Perubahan gagal disimpan. Coba lagi.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordMessage('');

    if (newPassword.length < appConfig.passwordMinLength) {
      setPasswordError(`Kata sandi baru minimal ${appConfig.passwordMinLength} karakter.`);
      return;
    }
    if (!/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setPasswordError('Kata sandi baru wajib mengandung huruf dan angka.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi kata sandi tidak sama.');
      return;
    }

    setSavingPassword(true);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMessage('Kata sandi diubah. Silakan masuk kembali dengan kata sandi baru.');
    } catch (err: any) {
      setPasswordError(
        err?.response?.data?.error?.message ?? 'Kata sandi gagal diubah. Coba lagi.'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const [deletingAccount, setDeletingAccount] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

  const requestLogout = () => setConfirmLogout(true);
  const performLogout = async () => {
    setConfirmLogout(false);
    try {
      await authApi.logout();
    } catch {
      // Tetap arahkan ke login; sesi lokal dibersihkan di bawah.
    } finally {
      // Samakan dengan WebHeader: sesi lokal selalu dibersihkan walau API gagal.
      localStorage.removeItem('access_token');
      localStorage.removeItem('user');
      navigate('/login', { replace: true });
    }
  };

  const requestDeleteAccount = () => setConfirmDeleteAccount(true);
  const performDeleteAccount = async () => {
    setConfirmDeleteAccount(false);
    setDeletingAccount(true);
    try {
      await authApi.deleteAccount();
      navigate('/login', { replace: true });
    } catch (err: any) {
      setPasswordError(err?.response?.data?.error?.message ?? 'Gagal menghapus akun.');
    } finally {
      setDeletingAccount(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary-600/20 border-b-primary-600" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="space-y-6">
        <PageHeading title="Profil & pengaturan" />
        <InfoAlert title="Profil tidak dapat dimuat" icon="triangle-alert">
          {error || 'Data akun belum tersedia.'}
        </InfoAlert>
        <Button fullWidth={false} icon="refresh-cw" onClick={() => window.location.reload()}>
          Muat ulang
        </Button>
      </div>
    );
  }

  const initial = profile.name.trim().charAt(0).toUpperCase() || 'G';

  return (
    <div className="space-y-6">
      <PageHeading
        title="Profil & pengaturan"
        subtitle="Kelola data akun dan keamanan masuk Anda."
      />

      <section className="card">
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[18px] bg-primary-600 text-[24px] font-bold text-white">
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[18px] font-bold text-neutral-900">{profile.name}</h2>
            <p className="truncate text-[13px] text-neutral-500">{profile.email}</p>
          </div>
          <span className={profile.emailVerifiedAt ? 'badge-success' : 'badge-warning'}>
            <Icon name={profile.emailVerifiedAt ? 'mail-check' : 'triangle-alert'} size={12} />
            {profile.emailVerifiedAt ? 'Email terverifikasi' : 'Email belum diverifikasi'}
          </span>
        </div>

        <dl className="mt-5 grid gap-3 border-t border-neutral-500/10 pt-5 text-[13px] sm:grid-cols-2">
          <div>
            <dt className="text-neutral-500">Bergabung sejak</dt>
            <dd className="mt-0.5 font-medium text-neutral-900">{formatDate(profile.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-neutral-500">Paket</dt>
            <dd className="mt-0.5 font-medium text-neutral-900">
              {profile.isPremium && profile.premiumUntil
                ? `Premium sampai ${formatDate(profile.premiumUntil)}`
                : 'Gratis'}
            </dd>
          </div>
        </dl>
      </section>

      <section className="card">
        <h2 className="text-[17px] font-bold text-neutral-900">Data akun</h2>
        <p className="mt-1 text-[13px] leading-6 text-neutral-500">
          Nama tampil di beranda. Zona waktu dipakai untuk jadwal pengingat.
        </p>

        <form onSubmit={saveProfile} className="mt-5 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">Nama</span>
            <input
              className="field"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              required
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">
              Zona waktu
            </span>
            <select
              className="field"
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
            >
              {TIMEZONES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">Email</span>
            <input className="field bg-surface-50 text-neutral-500" value={profile.email} disabled />
          </label>

          {profileError && <p className="text-[13px] font-medium text-danger-600">{profileError}</p>}
          {profileMessage && <p className="text-[13px] font-medium text-success-600">{profileMessage}</p>}

          <Button type="submit" loading={savingProfile} fullWidth={false} className="min-w-[180px]">
            Simpan perubahan
          </Button>
        </form>
      </section>

      <section className="card">
        <h2 className="text-[17px] font-bold text-neutral-900">Ubah kata sandi</h2>
        <p className="mt-1 text-[13px] leading-6 text-neutral-500">
          Setelah kata sandi diubah, semua sesi lain akan keluar.
        </p>

        <form onSubmit={savePassword} className="mt-5 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">
              Kata sandi saat ini
            </span>
            <input
              type="password"
              className="field"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">
                Kata sandi baru
              </span>
              <input
                type="password"
                className="field"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                minLength={appConfig.passwordMinLength}
                required
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">
                Ulangi kata sandi baru
              </span>
              <input
                type="password"
                className="field"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                minLength={appConfig.passwordMinLength}
                required
              />
            </label>
          </div>

          <p className="text-[12px] text-neutral-500">
            Minimal {appConfig.passwordMinLength} karakter, mengandung huruf dan angka.
          </p>

          {passwordError && (
            <p className="text-[13px] font-medium text-danger-600">{passwordError}</p>
          )}
          {passwordMessage && (
            <p className="text-[13px] font-medium text-success-600">{passwordMessage}</p>
          )}

          <Button
            type="submit"
            variant="secondary"
            loading={savingPassword}
            fullWidth={false}
            className="min-w-[180px]"
          >
            Simpan kata sandi
          </Button>
        </form>
      </section>

      <section className="card">
        <h2 className="text-[17px] font-bold text-neutral-900">Premium</h2>
        <p className="mt-1 text-[13px] leading-6 text-neutral-500">
          Tingkatkan ke Premium untuk fitur tambahan.
        </p>
        <Button
          icon="circle-check"
          fullWidth={false}
          className="mt-4 min-w-[160px]"
          onClick={() => navigate('/premium')}
        >
          Lihat pembayaran
        </Button>
      </section>

      <section className="card">
        <h2 className="text-[17px] font-bold text-danger-600">Hapus akun</h2>
        <p className="mt-1 text-[13px] leading-6 text-neutral-500">
          Menghapus akun beserta data medis dan file. Tindakan ini tidak dapat dibatalkan.
        </p>
        <button
          type="button"
          disabled={deletingAccount}
          onClick={requestDeleteAccount}
          className="mt-4 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-control border border-danger-600/30 bg-white px-4 py-3 text-[16px] font-semibold text-danger-600 transition-colors hover:bg-danger-100 disabled:opacity-50"
        >
          {deletingAccount ? 'Menghapus…' : 'Hapus akun'}
        </button>
      </section>

      <section className="card">
        <h2 className="text-[17px] font-bold text-neutral-900">Sesi</h2>
        <p className="mt-1 text-[13px] leading-6 text-neutral-500">
          Keluar dari perangkat ini. Data pemeriksaan Anda tetap tersimpan.
        </p>
        <Button
          variant="secondary"
          icon="log-out"
          fullWidth={false}
          className="mt-4 min-w-[160px]"
          onClick={requestLogout}
        >
          Keluar
        </Button>
      </section>

      <ConfirmDialog
        open={confirmLogout}
        title="Keluar akun"
        message="Yakin ingin keluar dari akun ini?"
        confirmLabel="Keluar"
        loading={false}
        onConfirm={performLogout}
        onCancel={() => setConfirmLogout(false)}
      />

      <ConfirmDialog
        open={confirmDeleteAccount}
        title="Hapus akun"
        message="Hapus akun beserta seluruh data medis? Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Hapus"
        danger
        loading={deletingAccount}
        onConfirm={performDeleteAccount}
        onCancel={() => setConfirmDeleteAccount(false)}
      />
    </div>
  );
}
