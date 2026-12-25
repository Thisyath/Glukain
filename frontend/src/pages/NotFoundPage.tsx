import { Link, useNavigate } from 'react-router-dom';
import PageHeading from '../components/PageHeading';
import Button from '../components/Button';
import { Icon } from '../components/icons';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center space-y-4 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-[18px] bg-primary-600/10 text-primary-600">
        <Icon name="triangle-alert" size={28} />
      </span>
      <PageHeading title="Halaman tidak ditemukan" subtitle="Tautan mungkin salah atau halaman telah dipindahkan." />
      <Button fullWidth={false} onClick={() => navigate('/')}>
        Kembali ke beranda
      </Button>
      <Link to="/dashboard" className="text-[13px] font-semibold text-primary-600 hover:underline">
        Buka dashboard
      </Link>
    </div>
  );
}
