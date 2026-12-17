import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, type AdminUserSummary } from '../api/admin';
import PageHeading from '../components/PageHeading';
import InfoAlert from '../components/InfoAlert';
import Button from '../components/Button';
import { Icon } from '../components/icons';
import { formatDate } from '../lib/format';

export default function AdminUsersPage() {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AdminUserSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = (q = query, p = page) => {
    setLoading(true);
    setError('');
    adminApi
      .listUsers(q, p, 20)
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
        setPage(res.page);
      })
      .catch(() => setError('Daftar akun tidak dapat dimuat.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load('', 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    load(query, 1);
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="Kelola akun pasien"
        subtitle="Cari akun, lihat metadata, dan bantu pemulihan akses. Data medis tidak ditampilkan."
      />

      <form onSubmit={submitSearch} className="flex gap-2">
        <input
          className="field flex-1"
          placeholder="Cari nama atau email"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button type="submit" fullWidth={false} className="min-w-[100px]">
          Cari
        </Button>
      </form>

      {loading && (
        <div className="flex items-center justify-center py-24">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary-600/20 border-b-primary-600" />
        </div>
      )}

      {!loading && error && (
        <InfoAlert title="Gagal memuat" icon="triangle-alert">
          {error}
        </InfoAlert>
      )}

      {!loading && !error && items.length === 0 && (
        <InfoAlert title="Tidak ada akun" icon="info">
          Tidak ada akun yang cocok.
        </InfoAlert>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-[13px]">
            <thead className="border-b border-neutral-500/10 bg-surface-50 text-left text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-medium">Nama</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Status email</th>
                <th className="px-4 py-3 font-medium">Dokumen</th>
                <th className="px-4 py-3 font-medium">Paket</th>
                <th className="px-4 py-3 font-medium">Dibuat</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {items.map((user) => (
                <tr key={user.id} className="border-b border-neutral-500/5 last:border-0">
                  <td className="px-4 py-3 font-medium text-neutral-900">{user.name}</td>
                  <td className="px-4 py-3 text-neutral-500">{user.email}</td>
                  <td className="px-4 py-3">
                    <span className={user.emailVerifiedAt ? 'badge-success' : 'badge-warning'}>
                      {user.emailVerifiedAt ? 'Terverifikasi' : 'Belum'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-neutral-500">{user.documentCount}</td>
                  <td className="px-4 py-3 text-neutral-500">{user.subscriptionStatus}</td>
                  <td className="px-4 py-3 text-neutral-500">{formatDate(user.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/admin/users/${user.id}`}
                      className="inline-flex items-center gap-1 text-primary-600 hover:underline"
                    >
                      Detail <Icon name="chevron-right" size={14} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !error && total > items.length && (
        <div className="flex items-center justify-between text-[13px] text-neutral-500">
          <span>
            Halaman {page} dari {Math.max(1, Math.ceil(total / 20))}
          </span>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              fullWidth={false}
              className="min-w-[90px]"
              disabled={page <= 1}
              onClick={() => load(query, page - 1)}
            >
              Sebelumnya
            </Button>
            <Button
              variant="secondary"
              fullWidth={false}
              className="min-w-[90px]"
              disabled={page * 20 >= total}
              onClick={() => load(query, page + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
