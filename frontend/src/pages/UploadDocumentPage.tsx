import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { documentsApi } from '../api/documents';
import { appConfig } from '../config';
import PageHeading from '../components/PageHeading';
import Button from '../components/Button';
import { Icon, type IconName } from '../components/icons';
import { fileTypeLabel, formatBytes } from '../lib/format';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const MAX_SIZE = appConfig.maxUploadSizeMb * 1024 * 1024;

const GUIDANCE: Array<{ icon: IconName; title: string; description: string }> = [
  { icon: 'sun', title: 'Cahaya cukup', description: 'Hindari bayangan dan pantulan lampu.' },
  { icon: 'focus', title: 'Tidak buram', description: 'Pegang kamera stabil dan fokuskan teks.' },
  {
    icon: 'file-text',
    title: 'Seluruh halaman terlihat',
    description: 'Jangan memotong nama pemeriksaan atau satuan.',
  },
];


export default function UploadDocumentPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [creatingManual, setCreatingManual] = useState(false);
  const [error, setError] = useState('');

  const resetFile = () => {
    setFile(null);
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFile = (selectedFile: File) => {
    if (!ALLOWED_TYPES.includes(selectedFile.type)) {
      setError('Format tidak didukung. Gunakan JPG, PNG, atau PDF.');
      resetFile();
      return;
    }
    if (selectedFile.size > MAX_SIZE) {
      setError(`File terlalu besar. Maksimal ${appConfig.maxUploadSizeMb} MB.`);
      resetFile();
      return;
    }

    setError('');
    setFile(selectedFile);

    if (selectedFile.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => setPreview(event.target?.result as string);
      reader.readAsDataURL(selectedFile);
    } else {
      setPreview(null);
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) handleFile(dropped);
  };

  const handleManual = async () => {
    setCreatingManual(true);
    setError('');
    try {
      const result = await documentsApi.createManual();
      navigate(`/confirm/${result.id}`);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Gagal membuat input manual.');
    } finally {
      setCreatingManual(false);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setIsLoading(true);
    setError('');

    try {
      const result = await documentsApi.upload(file);
      navigate(`/processing/${result.id}`);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Unggah gagal. Coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="Unggah dokumen dokter"
        subtitle="Gunakan hasil pemeriksaan atau resep. Kami bantu membaca nilainya; Anda tetap meninjau hasilnya."
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-control bg-danger-100 p-4 text-[14px] text-danger-600"
        >
          <Icon name="triangle-alert" size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Hero upload zone */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[17px] font-bold text-neutral-900">Tambahkan dokumen</h2>
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-surface-50 px-3 py-1.5 text-[12px] font-medium text-neutral-500">
            <Icon name="file-text" size={14} />
            JPG, PNG, PDF • Maks. {appConfig.maxUploadSizeMb} MB
          </span>
        </div>

        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-stretch justify-between gap-4 rounded-xl border-2 border-dashed px-5 py-4 transition-colors sm:flex-row sm:items-center ${
            dragActive
              ? 'border-[#1D4ED8] bg-[#1D4ED8]/5'
              : 'border-neutral-500/25 bg-white hover:border-[#1D4ED8]/40'
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#1D4ED8]/10 text-[#1D4ED8] ${
                dragActive ? 'scale-105' : ''
              }`}
            >
              <Icon name="cloud-upload" size={24} />
            </span>
            <div>
              <p className="text-[15px] font-semibold text-neutral-900">Tarik file ke sini</p>
              <p className="text-[13px] text-neutral-500">atau pilih dari perangkat Anda</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="secondary"
              fullWidth={false}
              icon="folder-open"
              onClick={() => fileInputRef.current?.click()}
              className="!border-neutral-500/25 !bg-white !text-[#1D4ED8] hover:!border-primary-600 hover:!bg-white hover:!ring-2 hover:!ring-primary-600/30"
            >
              Pilih file
            </Button>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,application/pdf"
          className="hidden"
          onChange={(event) => event.target.files?.[0] && handleFile(event.target.files[0])}
        />
      </section>

      {/* 3-column tips strip */}
      <section className="card">
        <h2 className="text-[15px] font-bold text-neutral-900">Agar hasil terbaca jelas</h2>

        <ul className="mt-2">
          {GUIDANCE.map((item) => (
            <li
              key={item.title}
              className="flex items-start gap-3 border-b border-neutral-500/10 py-3 last:border-b-0 last:pb-0"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-surface-50 text-[#1D4ED8]">
                <Icon name={item.icon} size={18} />
              </span>
              <div>
                <p className="text-[14px] font-semibold text-neutral-900">{item.title}</p>
                <p className="text-[12px] leading-5 text-neutral-500">{item.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Preview & action bar with smooth expand */}
      <section className="space-y-3">
        <div
          className={`${
            file ? 'block' : 'hidden'
          }`}
        >
          {file && (
            <div className="flex items-center gap-3 rounded-xl border border-neutral-500/10 bg-white p-4">
              {preview ? (
                <img
                  src={preview}
                  alt={`Pratinjau ${file.name}`}
                  className="h-12 w-12 shrink-0 rounded-control object-cover"
                />
              ) : (
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-control bg-surface-50 text-[#1D4ED8]">
                  <Icon name="file-text" size={22} />
                </span>
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-neutral-900">{file.name}</p>
                <p className="text-[12px] text-neutral-500">
                  {fileTypeLabel(file.type)}, {formatBytes(file.size)}
                </p>
              </div>

              <button
                type="button"
                onClick={resetFile}
                className="shrink-0 rounded-control p-2 text-neutral-500 transition-colors hover:bg-surface-50 hover:text-danger-600"
                aria-label="Hapus file"
                title="Hapus file"
              >
                <Icon name="trash-2" size={18} />
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          {!file ? (
            <p className="text-[13px] text-neutral-500">Belum ada file dipilih.</p>
          ) : (
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-neutral-900">{file.name}</p>
              <p className="text-[12px] text-neutral-500">
                {fileTypeLabel(file.type)}, {formatBytes(file.size)}
              </p>
            </div>
          )}

          <Button
            icon="upload"
            onClick={handleUpload}
            disabled={!file}
            loading={isLoading}
            className="sm:max-w-[220px] !bg-[#1D4ED8] hover:!bg-[#1E40AF]"
          >
            Unggah dan baca
          </Button>
        </div>
      </section>

      {/* Manual input */}
      <section className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[15px] font-bold text-neutral-900">Tidak punya dokumen?</h2>
          <p className="text-[12px] text-neutral-500">Input nilai laboratorium secara manual.</p>
        </div>
        <Button
          variant="secondary"
          fullWidth={false}
          onClick={handleManual}
          loading={creatingManual}
          className="sm:max-w-[200px]"
        >
          Input manual
        </Button>
      </section>

      {/* privacy footer */}
      <div className="flex items-center gap-2 text-[12px] text-neutral-500">
        <Icon name="shield-check" size={16} className="text-[#1D4ED8]" />
        <span>Data medis Anda privat. Dokumen hanya tersedia di akun Anda.</span>
      </div>
    </div>
  );
}