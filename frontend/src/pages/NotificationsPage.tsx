import { useEffect, useState } from 'react';
import { notificationsApi, type NotificationItem } from '../api/notifications';
import PageHeading from '../components/PageHeading';
import InfoAlert from '../components/InfoAlert';
import { Icon } from '../components/icons';
import { formatDate } from '../lib/format';

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [tab, setTab] = useState<'all' | 'unread' | 'risk'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    notificationsApi
      .list()
      .then((data) => {
        if (active) setItems(data);
      })
      .catch(() => {
        if (active) setError('Notifikasi tidak dapat dimuat.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredItems = items.filter((item) => {
    if (tab === 'unread') return !item.isRead;
    if (tab === 'risk') return item.type === 'HIGH_RISK_ALERT';
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeading title="Notifikasi" subtitle="Pesan dan pengingat dari sistem." />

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
        <InfoAlert title="Belum ada notifikasi" icon="bell">
          Notifikasi akan muncul di sini saat ada pembaruan.
        </InfoAlert>
      )}

      {!loading && !error && (
        <div className="flex flex-wrap gap-2">
          {([
            { key: 'all', label: 'Semua' },
            { key: 'unread', label: 'Belum dibaca' },
            { key: 'risk', label: 'Arsip risiko' },
          ] as const).map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => setTab(option.key)}
              className={`min-h-[36px] rounded-control px-3 text-[13px] font-semibold transition-colors ${
                tab === option.key
                  ? 'bg-primary-600 text-white'
                  : 'border border-neutral-500/15 bg-white text-neutral-500 hover:text-neutral-900'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      {!loading && !error && filteredItems.length === 0 && items.length > 0 && (
        <InfoAlert title="Tidak ada notifikasi" icon="bell">
          Tidak ada notifikasi pada tab ini.
        </InfoAlert>
      )}

      {!loading && !error && filteredItems.length > 0 && (
        <ul className="space-y-3">
          {filteredItems.map((item) => (
            <li key={item.id} className="card flex gap-3">
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-control bg-primary-600/10 text-primary-600">
                <Icon name="bell" size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-neutral-900">{item.title}</p>
                <p className="mt-0.5 text-[13px] leading-6 text-neutral-500">{item.body}</p>
                <p className="mt-1 text-[11px] text-neutral-500/70">{formatDate(item.createdAt)}</p>
              </div>
              {!item.isRead && (
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary-600" aria-label="Belum dibaca" />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
