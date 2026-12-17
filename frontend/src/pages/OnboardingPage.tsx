import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeading from '../components/PageHeading';
import Button from '../components/Button';
import { Icon } from '../components/icons';

export default function OnboardingPage() {
  const navigate = useNavigate();
  const [diabetesType, setDiabetesType] = useState('tipe-2');
  const [diagnosisYear, setDiagnosisYear] = useState('');
  const [targetHba1c, setTargetHba1c] = useState('7');

  const finish = () => {
    localStorage.setItem(
      'onboarding',
      JSON.stringify({ diabetesType, diagnosisYear, targetHba1c, completedAt: new Date().toISOString() })
    );
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="space-y-6">
      <PageHeading title="Lengkapi profil medis awal" subtitle="Bantu kami menyesuaikan panduan (opsional)." />
      <section className="card space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">Jenis diabetes</span>
          <select className="field" value={diabetesType} onChange={(e) => setDiabetesType(e.target.value)}>
            <option value="tipe-1">Tipe 1</option>
            <option value="tipe-2">Tipe 2</option>
            <option value="gestasional">Gestasional</option>
            <option value="lainnya">Lainnya</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">Tahun diagnosis</span>
          <input
            className="field"
            type="number"
            value={diagnosisYear}
            onChange={(e) => setDiagnosisYear(e.target.value)}
            placeholder="Contoh: 2020"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-neutral-900">Target HbA1c (%)</span>
          <input
            className="field"
            type="number"
            step="0.1"
            value={targetHba1c}
            onChange={(e) => setTargetHba1c(e.target.value)}
          />
        </label>
        <Button onClick={finish}>Selesai</Button>
        <button
          type="button"
          onClick={() => navigate('/dashboard', { replace: true })}
          className="text-[13px] font-semibold text-neutral-500 hover:underline"
        >
          Lewati
        </button>
      </section>
      <div className="flex items-center gap-2 text-[12px] text-neutral-500">
        <Icon name="shield-check" size={16} className="text-primary-600" />
        <span>Disimpan di perangkat ini. Dapat diubah nanti.</span>
      </div>
    </div>
  );
}
