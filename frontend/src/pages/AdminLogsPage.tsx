import { useEffect, useState } from 'react';
import { adminApi, type ExtractionFailure, type AuditLogEntry } from '../api/admin';
import PageHeading from '../components/PageHeading';
import InfoAlert from '../components/InfoAlert';
import { formatDate } from '../lib/format';

type Tab = 'failures' | 'audit';

export default function AdminLogsPage() {
  const [tab, setTab] = useState<Tab>('failures');
  const [failures, setFailures] = useState<ExtractionFailure[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const request =
      tab === 'failures'
        ? adminApi.extractionFailures(1, 50).then((r) => setFailures(r.items))
        : adminApi.auditLogs({ page: 1, limit: 50 }).then((r) => setLogs(r.items));

    request
      .catch(() => {
        if (active) setError('Data tidak dapat dimuat.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tab]);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Log & kegagalan ekstraksi"
        subtitle="Tinjau dokumen yang gagal diproses dan jejak audit tindakan admin."
      />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('failures')}
          className={`rounded-control px-4 py-2 text-[14px] font-medium transition-colors ${
            tab === 'failures'
              ? 'bg-primary-600 text-white'
              : 'bg-surface-50 text-neutral-500 hover:text-neutral-900'
          }`}
        >
          Kegagalan ekstraksi
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`rounded-control px-4 py-2 text-[14px] font-medium transition-colors ${
            tab === 'audit'
              ? 'bg-primary-600 text-white'
              : 'bg-surface-50 text-neutral-500 hover:text-neutral-900'
          }`}
        >
          Log audit
        </button>
      </div>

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

      {!loading && !error && tab === 'failures' && failures.length === 0 && (
        <InfoAlert title="Tidak ada kegagalan" icon="check">
          Belum ada dokumen yang gagal diproses.
        </InfoAlert>
      )}

      {!loading && !error && tab === 'failures' && failures.length > 0 && (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-[13px]">
            <thead className="border-b border-neutral-500/10 bg-surface-50 text-left text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-medium">Berkas</th>
                <th className="px-4 py-3 font-medium">Pengguna</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Pesan</th>
                <th className="px-4 py-3 font-medium">Diunggah</th>
              </tr>
            </thead>
            <tbody>
              {failures.map((f) => (
                <tr key={f.id} className="border-b border-neutral-500/5 last:border-0">
                  <td className="px-4 py-3 font-medium text-neutral-900">{f.originalName}</td>
                  <td className="px-4 py-3 text-neutral-500 break-all">{f.userId}</td>
                  <td className="px-4 py-3">
                    <span className="badge-warning">{f.status}</span>
                  </td>
                  <td className="px-4 py-3 text-neutral-500">{f.errorMessage ?? '—'}</td>
                  <td className="px-4 py-3 text-neutral-500">{formatDate(f.uploadedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !error && tab === 'audit' && logs.length === 0 && (
        <InfoAlert title="Belum ada log" icon="file-text">
          Log audit akan muncul setelah tindakan admin.
        </InfoAlert>
      )}

      {!loading && !error && tab === 'audit' && logs.length > 0 && (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-[13px]">
            <thead className="border-b border-neutral-500/10 bg-surface-50 text-left text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-medium">Waktu</th>
                <th className="px-4 py-3 font-medium">Pelaku</th>
                <th className="px-4 py-3 font-medium">Sasaran</th>
                <th className="px-4 py-3 font-medium">Aksi</th>
                <th className="px-4 py-3 font-medium">Alasan</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-neutral-500/5 last:border-0">
                  <td className="px-4 py-3 text-neutral-500">{formatDate(l.createdAt)}</td>
                  <td className="px-4 py-3 text-neutral-500 break-all">{l.actorId ?? '—'}</td>
                  <td className="px-4 py-3 text-neutral-500 break-all">{l.targetId ?? '—'}</td>
                  <td className="px-4 py-3 font-medium text-neutral-900">{l.action}</td>
                  <td className="px-4 py-3 text-neutral-500">{l.reason ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
