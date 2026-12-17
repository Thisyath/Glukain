import Button from './Button';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-card bg-white p-6 shadow-modal">
        <h2 className="text-[18px] font-bold text-neutral-900">{title}</h2>
        <p className="mt-2 text-[14px] leading-6 text-neutral-500">{message}</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="secondary"
            fullWidth={false}
            onClick={onCancel}
            disabled={loading}
            className="min-w-[120px]"
          >
            {cancelLabel}
          </Button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`inline-flex min-h-[48px] min-w-[120px] items-center justify-center rounded-control px-4 py-3 text-[16px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              danger
                ? 'bg-danger-600 text-white hover:bg-danger-600/90'
                : 'bg-primary-600 text-white hover:bg-primary-600/90'
            }`}
          >
            {loading ? 'Memproses…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}