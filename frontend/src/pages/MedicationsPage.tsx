import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { medicationsApi, type MedicationOverview } from '../api/medications';
import { appConfig } from '../config';
import PageHeading from '../components/PageHeading';
import ConfirmDialog from '../components/ConfirmDialog';
import InfoAlert from '../components/InfoAlert';
import Button from '../components/Button';
import { Icon } from '../components/icons';

export default function MedicationsPage() {
  const [data, setData] = useState<MedicationOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [busyLogId, setBusyLogId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; label: string } | null>(null);
  const [deletingMedication, setDeletingMedication] = useState(false);

  const MEDICATION_OPTIONS = [
  'Metformin',
  'Glimepiride',
  'Glibenclamide',
  'Gliclazide',
  'Sitagliptin',
  'Linagliptin',
  'Empagliflozin',
  'Dapagliflozin',
  'Pioglitazone',
  'Acarbose',
  'Repaglinide',
  'Insulin (kerja cepat)',
  'Insulin (kerja panjang)',
  'Insulin (campuran)',
];

  const [name, setName] = useState('');
  const [nameSelect, setNameSelect] = useState('');
  const [dose, setDose] = useState('');
  const [times, setTimes] = useState<string[]>(['08:00']);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await medicationsApi.getOverview());
    } catch {
      setError('Data obat tidak dapat dimuat. Coba lagi sebentar lagi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setName('');
    setNameSelect('');
    setDose('');
    setTimes(['08:00']);
    setFormError('');
    setEditingId(null);
  };

  const startEdit = (medication: { id: string; name: string; dose: string; times: string[] }) => {
    if (MEDICATION_OPTIONS.includes(medication.name)) {
      setNameSelect(medication.name);
    } else {
      setNameSelect('__other__');
    }
    setName(medication.name);
    setDose(medication.dose);
    setTimes(medication.times.length ? medication.times : ['08:00']);
    setEditingId(medication.id);
    setFormOpen(true);
    setFormError('');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');

    if (!name.trim() || !dose.trim()) {
      setFormError('Nama dan dosis obat wajib diisi.');
      return;
    }
    if (times.length === 0) {
      setFormError('Tambahkan minimal satu jam minum.');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await medicationsApi.update(editingId, { name, dose, times });
      } else {
        await medicationsApi.create({ name, dose, times });
      }
      resetForm();
      setFormOpen(false);
      await load();
    } catch (err: any) {
      setFormError(err?.response?.data?.error?.message ?? 'Obat gagal disimpan. Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const toggleDose = async (logId: string, current: string) => {
    setBusyLogId(logId);
    try {
      await medicationsApi.setLogStatus(logId, current === 'CONFIRMED' ? 'PENDING' : 'CONFIRMED');
      await load();
    } catch {
      setError('Status minum obat gagal diperbarui.');
    } finally {
      setBusyLogId(null);
    }
  };

  const confirmDeleteMedication = async () => {
    if (!pendingDelete) return;
    setDeletingMedication(true);
    try {
      await medicationsApi.remove(pendingDelete.id);
      await load();
    } catch {
      setError('Obat gagal dihapus.');
    } finally {
      setDeletingMedication(false);
      setPendingDelete(null);
    }
  };

  const pendingToday = data?.today.filter((item) => item.status !== 'CONFIRMED').length ?? 0;
  const adherence =
    data && data.weekly.total > 0
      ? Math.round((data.weekly.confirmed / data.weekly.total) * 100)
      : null;

  return (
    <div className="space-y-6">
      <PageHeading
        title="Pengingat obat"
        subtitle="Catat jadwal obat dari resep dokter dan tandai setiap dosis yang sudah diminum."
        actions={
          <Button
            fullWidth={false}
            icon={formOpen ? 'x' : 'pill'}
            variant={formOpen ? 'secondary' : 'primary'}
            onClick={() => {
              setFormOpen((open) => !open);
              setFormError('');
            }}
          >
            {formOpen ? 'Tutup' : 'Tambah obat'}
          </Button>
        }
      />

      {error && (
        <InfoAlert title="Ada masalah" icon="triangle-alert">
          {error}
        </InfoAlert>
      )}

      {formOpen && (
        <section className="card">
          <h2 className="text-[17px] font-bold text-neutral-900">{editingId ? 'Edit obat' : 'Obat baru'}</h2>
          <p className="mt-1 text-[13px] leading-6 text-neutral-500">
            Salin nama dan dosis persis seperti pada resep.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">
                  Nama obat
                </span>
                <div className="relative">
                  <select
                    className="field appearance-none pr-12"
                    value={nameSelect}
                    onChange={(event) => {
                      const value = event.target.value;
                      setNameSelect(value);
                      if (value && value !== '__other__') {
                        setName(value);
                      } else if (value === '__other__') {
                        setName('');
                      }
                    }}
                    required
                  >
                    <option value="">Pilih nama obat</option>
                    {MEDICATION_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                    <option value="__other__">Lainnya (ketik sendiri)</option>
                  </select>
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500">
                    <Icon name="chevron-down" size={18} />
                  </span>
                </div>
                {nameSelect === '__other__' && (
                  <input
                    className="field mt-2"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Ketik nama obat"
                    maxLength={100}
                    required
                  />
                )}
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">Dosis</span>
                <input
                  className="field"
                  value={dose}
                  onChange={(event) => setDose(event.target.value)}
                  placeholder="Contoh: 500 mg, 1 tablet"
                  maxLength={50}
                  required
                />
              </label>
            </div>

            <div>
              <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">
                Jam minum
              </span>
              <div className="space-y-2">
                {times.map((time, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="time"
                      className="field max-w-[160px]"
                      value={time}
                      onChange={(event) =>
                        setTimes((current) =>
                          current.map((item, position) =>
                            position === index ? event.target.value : item
                          )
                        )
                      }
                      required
                    />
                    {times.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setTimes((current) => current.filter((_, i) => i !== index))}
                        className="grid h-11 w-11 place-items-center rounded-control text-neutral-500 transition-colors hover:bg-surface-50 hover:text-danger-600"
                        aria-label="Hapus jam"
                      >
                        <Icon name="trash-2" size={18} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {times.length < appConfig.medicationMaxTimesPerDay && (
                <button
                  type="button"
                  onClick={() => setTimes((current) => [...current, '12:00'])}
                  className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary-600 hover:underline"
                >
                  <Icon name="calendar-check" size={15} />
                  Tambah jam lain
                </button>
              )}
            </div>

            {formError && <p className="text-[13px] font-medium text-danger-600">{formError}</p>}

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="submit" loading={saving} className="sm:max-w-[220px]">
                Simpan obat
              </Button>
              <Button
                variant="secondary"
                className="sm:max-w-[160px]"
                onClick={() => {
                  resetForm();
                  setFormOpen(false);
                }}
              >
                Batal
              </Button>
            </div>
          </form>
        </section>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary-600/20 border-b-primary-600" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              icon="pill"
              label="Jadwal hari ini"
              value={`${data?.today.length ?? 0}`}
              unit="dosis"
            />
            <StatCard icon="clock-3" label="Belum ditandai" value={`${pendingToday}`} unit="dosis" />
            <StatCard
              icon="square-check"
              label="Kepatuhan 7 hari"
              value={adherence === null ? '—' : `${adherence}`}
              unit={adherence === null ? '' : '%'}
            />
          </div>

          <section className="card">
            <h2 className="text-[17px] font-bold text-neutral-900">Dosis hari ini</h2>

            {!data || data.today.length === 0 ? (
              <p className="mt-3 text-[14px] leading-6 text-neutral-500">
                Belum ada jadwal minum untuk hari ini.{' '}
                <button
                  type="button"
                  onClick={() => setFormOpen(true)}
                  className="font-semibold text-primary-600 hover:underline"
                >
                  Tambah obat pertama Anda
                </button>
                .
              </p>
            ) : (
              <ul className="mt-4 space-y-1">
                {data.today.map((item) => {
                  const taken = item.status === 'CONFIRMED';
                  return (
                    <li
                      key={item.logId}
                      className="flex flex-wrap items-center gap-3 border-b border-neutral-500/10 py-3 last:border-none last:pb-0"
                    >
                      <span
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-control ${
                          taken ? 'bg-success-100 text-success-600' : 'bg-surface-50 text-primary-600'
                        }`}
                      >
                        <Icon name={taken ? 'circle-check' : 'pill'} size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-neutral-900">
                          {item.medicationName}
                        </p>
                        <p className="text-[12px] text-neutral-500">
                          {item.time}, {item.dose}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleDose(item.logId, item.status)}
                        disabled={busyLogId === item.logId}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-control px-3 text-[13px] font-semibold transition-colors disabled:opacity-60 ${
                          taken
                            ? 'bg-success-100 text-success-600 hover:bg-success-100/70'
                            : 'border border-neutral-500/25 bg-white text-primary-600 hover:border-primary-600 hover:bg-white hover:ring-2 hover:ring-primary-600/30'
                        }`}
                      >
                        {busyLogId === item.logId ? (
                          <Icon name="loader-circle" size={14} className="animate-spin" />
                        ) : (
                          <Icon name={taken ? 'check' : 'square-check'} size={14} />
                        )}
                        {taken ? 'Sudah diminum' : 'Tandai diminum'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {data && data.today.length > 0 && (
              <p className="mt-4 text-[12px] leading-5 text-neutral-500">
                Tandai setiap dosis setelah diminum agar catatan kepatuhan akurat.
              </p>
            )}
          </section>

          <section className="card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[17px] font-bold text-neutral-900">Obat terdaftar</h2>
              <Link
                to="/upload"
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary-600 hover:underline"
              >
                <Icon name="file-text" size={15} />
                Unggah resep
              </Link>
            </div>

            {!data || data.medications.length === 0 ? (
              <p className="mt-3 text-[14px] text-neutral-500">Belum ada obat yang disimpan.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {data.medications.map((medication) => (
                  <li
                    key={medication.id}
                    className="flex flex-wrap items-start gap-3 rounded-control border border-neutral-500/10 p-3"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-surface-50 text-primary-600">
                      <Icon name="pill" size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold text-neutral-900">
                        {medication.name}{' '}
                        <span className="font-normal text-neutral-500">{medication.dose}</span>
                      </p>
                      <p className="mt-0.5 text-[12px] text-neutral-500">
                        {medication.times.length > 0
                          ? `Setiap hari pukul ${medication.times.join(', ')}`
                          : 'Belum ada jam minum'}
                      </p>
                    </div>
                    {!medication.isActive && <span className="badge-neutral">Nonaktif</span>}
                    <button
                      type="button"
                      onClick={() =>
                        startEdit({
                          id: medication.id,
                          name: medication.name,
                          dose: medication.dose,
                          times: medication.times,
                        })
                      }
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-control text-neutral-500 transition-colors hover:bg-primary-600/10 hover:text-primary-600"
                      aria-label={`Edit ${medication.name}`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete({ id: medication.id, label: medication.name })}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-control text-neutral-500 transition-colors hover:bg-danger-100 hover:text-danger-600"
                      aria-label={`Hapus ${medication.name}`}
                    >
                      <Icon name="trash-2" size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus obat"
        message={`Hapus jadwal ${pendingDelete?.label ?? ''}? Riwayat minum obat ini ikut terhapus.`}
        confirmLabel="Hapus"
        danger
        loading={deletingMedication}
        onConfirm={confirmDeleteMedication}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  unit,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="rounded-card border border-neutral-500/10 bg-white p-5 shadow-card">
      <div className="flex items-center gap-1.5 text-neutral-500">
        <Icon name={icon} size={16} />
        <span className="text-[12px] font-medium">{label}</span>
      </div>
      <p className="mt-3 flex items-baseline gap-1.5">
        <span className="text-[28px] font-bold leading-none tracking-tight text-neutral-900">
          {value}
        </span>
        {unit && <span className="text-[12px] text-neutral-500">{unit}</span>}
      </p>
    </div>
  );
}
