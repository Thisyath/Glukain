import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { adminApi, type AdminUserDetail } from '../api/admin';
import { appConfig } from '../config';
import PageHeading from '../components/PageHeading';
import PageBreadcrumb from '../components/PageBreadcrumb';
import InfoAlert from '../components/InfoAlert';
import Button from '../components/Button';
import { formatDate } from '../lib/format';

export default function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [user, setUser] = useState<AdminUserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');

  // Shared reason for actions
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  // Subscription
  const [subDays, setSubDays] = useState(String(appConfig.premiumDurationDays));
  // Delete confirm
  const [confirmEmail, setConfirmEmail] = useState('');

  const load = () => {
    if (!id) return;
    setLoading(true);
    setError('');
    adminApi
      .getUser(id)
      .then(setUser)
      .catch(() => setError('Detail akun tidak dapat dimuat.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const run = async (fn: () => Promise<void>, success: string) => {
    setBusy(true);
    setActionError('');
    setMessage('');
    try {
      await fn();
      setMessage(success);
      setReason('');
      load();
    } catch (err: any) {
      setActionError(err?.response?.data?.error?.message ?? 'Aksi gagal. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary-600/20 border-b-primary-600" />
      </div>
    );
  }

  if (error || !user || !id) {
    return (
      <div className="space-y-6">
        <PageBreadcrumb backTo="/admin/users" crumbs={[{ label: 'Admin', to: '/admin/users' }, { label: 'Kelola Akun', to: '/admin/users' }, { label: 'Detail Akun' }]} />
        <PageHeading title="Detail akun" />
        <InfoAlert title="Gagal memuat" icon="triangle-alert">
          {error || 'Akun tidak ditemukan.'}
        </InfoAlert>
        <Link to="/admin/users" className="text-primary-600 hover:underline">
          Kembali ke daftar akun
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title={user.name}
        subtitle={user.email}
        actions={
          <Link to="/admin/users" className="text-[14px] text-primary-600 hover:underline">
            ← Kembali
          </Link>
        }
      />

      {message && <InfoAlert title="Berhasil" icon="check">{message}</InfoAlert>}
      {actionError && (
        <InfoAlert title="Gagal" icon="triangle-alert">
          {actionError}
        </InfoAlert>
      )}

      <section className="card">
        <h2 className="text-[17px] font-bold text-neutral-900">Metadata akun</h2>
        <dl className="mt-4 grid gap-3 text-[13px] sm:grid-cols-2">
          <div>
            <dt className="text-neutral-500">ID</dt>
            <dd className="mt-0.5 font-medium text-neutral-900 break-all">{user.id}</dd>
          </div>
          <div>
            <dt className="text-neutral-500">Email terverifikasi</dt>
            <dd className="mt-0.5 font-medium text-neutral-900">
              {user.emailVerifiedAt ? formatDate(user.emailVerifiedAt) : 'Belum'}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Dibuat</dt>
            <dd className="mt-0.5 font-medium text-neutral-900">{formatDate(user.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-neutral-500">Login terakhir</dt>
            <dd className="mt-0.5 font-medium text-neutral-900">
              {user.lastLoginAt ? formatDate(user.lastLoginAt) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Dokumen</dt>
            <dd className="mt-0.5 font-medium text-neutral-900">{user.documentCount}</dd>
          </div>
          <div>
            <dt className="text-neutral-500">Paket</dt>
            <dd className="mt-0.5 font-medium text-neutral-900">
              {user.subscriptionStatus}
              {user.activeUntil ? ` (sampai ${formatDate(user.activeUntil)})` : ''}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Gagal login</dt>
            <dd className="mt-0.5 font-medium text-neutral-900">{user.failedLoginCount}</dd>
          </div>
          <div>
            <dt className="text-neutral-500">Terkunci sampai</dt>
            <dd className="mt-0.5 font-medium text-neutral-900">
              {user.lockedUntil ? formatDate(user.lockedUntil) : '—'}
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-[12px] text-neutral-500">
          Data medis pasien (nilai pemeriksaan, fase, catatan obat) tidak dapat dilihat admin.
        </p>
      </section>

      <section className="card space-y-4">
        <h2 className="text-[17px] font-bold text-neutral-900">Bantuan akun</h2>
        <p className="text-[13px] leading-6 text-neutral-500">
          Setiap tindakan wajib disertai alasan. Tindakan dicatat di log audit.
        </p>

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">Alasan</span>
          <textarea
            className="field min-h-[80px]"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Contoh: pasien lupa kata sandi, diminta via email"
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            fullWidth={false}
            className="min-w-[150px]"
            loading={busy}
            disabled={!reason.trim() || !user.lockedUntil}
            onClick={() =>
              run(() => adminApi.unlock(id, reason.trim()), 'Kunci login dibuka.')
            }
          >
            Buka kunci login
          </Button>
          <Button
            variant="secondary"
            fullWidth={false}
            className="min-w-[180px]"
            loading={busy}
            disabled={!reason.trim()}
            onClick={() =>
              run(
                () => adminApi.resendVerification(id, reason.trim()),
                'Kode verifikasi dikirim ke email pasien.'
              )
            }
          >
            Kirim ulang verifikasi
          </Button>
          <Button
            variant="secondary"
            fullWidth={false}
            className="min-w-[180px]"
            loading={busy}
            disabled={!reason.trim()}
            onClick={() =>
              run(
                () => adminApi.passwordReset(id, reason.trim()),
                'Kode reset kata sandi dikirim ke email pasien.'
              )
            }
          >
            Kirim reset kata sandi
          </Button>
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="text-[17px] font-bold text-neutral-900">Langganan</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">
              Perpanjang (hari)
            </span>
            <input
              type="number"
              min={1}
              className="field w-32"
              value={subDays}
              onChange={(event) => setSubDays(event.target.value)}
            />
          </label>
          <Button
            variant="secondary"
            fullWidth={false}
            className="min-w-[160px]"
            loading={busy}
            disabled={!reason.trim()}
            onClick={() =>
              run(
                () =>
                  adminApi.updateSubscription(id, {
                    action: 'EXTEND',
                    days: Number(subDays) || appConfig.premiumDurationDays,
                    reason: reason.trim(),
                  }),
                'Langganan diperpanjang.'
              )
            }
          >
            Perpanjang
          </Button>
          <Button
            variant="secondary"
            fullWidth={false}
            className="min-w-[140px]"
            loading={busy}
            disabled={!reason.trim()}
            onClick={() =>
              run(
                () =>
                  adminApi.updateSubscription(id, {
                    action: 'CANCEL',
                    reason: reason.trim(),
                  }),
                'Langganan dibatalkan.'
              )
            }
          >
            Batalkan
          </Button>
        </div>
        <p className="text-[12px] text-neutral-500">
          Gunakan alasan di bagian Bantuan akun.
        </p>
      </section>

      <section className="card space-y-4 border-danger-100">
        <h2 className="text-[17px] font-bold text-danger-600">Hapus akun</h2>
        <p className="text-[13px] leading-6 text-neutral-500">
          Menghapus akun beserta data medis dan file. Tindakan ini tidak dapat dibatalkan.
        </p>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">
            Ketik email akun untuk konfirmasi
          </span>
          <input
            className="field"
            value={confirmEmail}
            onChange={(event) => setConfirmEmail(event.target.value)}
            placeholder={user.email}
          />
        </label>
        <Button
          variant="secondary"
          fullWidth={false}
          className="min-w-[160px] border-danger-600 text-danger-600 hover:bg-danger-100"
          loading={busy}
          disabled={!reason.trim() || confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()}
          onClick={() =>
            run(
              () => adminApi.deleteUser(id, confirmEmail.trim(), reason.trim()),
              'Akun dihapus.'
            )
          }
        >
          Hapus akun
        </Button>
      </section>
    </div>
  );
}
