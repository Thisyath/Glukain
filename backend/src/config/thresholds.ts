import { env } from './env';

/**
 * Ambang batas klasifikasi fase & aturan makanan.
 * Semua ambang batas di file konfigurasi (nilai dibaca dari env), bukan hardcode.
 * Nilai bawah adalah usulan awal — wajib divalidasi dengan sumber medis/dosen.
 */

export const phaseThresholds = {
  hba1c: {
    controlled: env.thresholds.hba1cControlled,           // < 7.0 => CONTROLLED
    needsAttention: env.thresholds.hba1cNeedsAttention,   // 7.0 – 8.9 => NEEDS_ATTENTION
    highRisk: env.thresholds.hba1cHighRisk,               // >= 9.0 => HIGH_RISK
  },
  fastingGlucose: {
    highRisk: env.thresholds.fastingGlucoseHighRisk,      // >= 250 mg/dL => HIGH_RISK
  },
  randomGlucose: {
    highRisk: env.thresholds.randomGlucoseHighRisk,       // >= 300 mg/dL => HIGH_RISK
  },
  bloodPressure: {
    highRiskSystolic: env.thresholds.systolicHighRisk,    // >= 180 mmHg => HIGH_RISK
    highRiskDiastolic: env.thresholds.diastolicHighRisk,  // >= 120 mmHg => HIGH_RISK
  },
};

export const validationRanges = {
  hba1c: { min: 3, max: 20 },
  fastingGlucose: { min: 20, max: 800 },
  randomGlucose: { min: 20, max: 800 },
  totalCholesterol: { min: 50, max: 600 },
  ldl: { min: 20, max: 400 },
  hdl: { min: 10, max: 150 },
  triglyceride: { min: 30, max: 1000 },
  systolic: { min: 60, max: 260 },
  diastolic: { min: 30, max: 160 },
  weightKg: { min: 20, max: 300 },
};

export const phases = {
  CONTROLLED: { label: 'Terkontrol Baik', color: '#16A34A', bgColor: '#DCFCE7' },
  NEEDS_ATTENTION: { label: 'Perlu Perhatian', color: '#F5B301', bgColor: '#FEF3C7' },
  HIGH_RISK: { label: 'Berisiko Tinggi', color: '#DC2626', bgColor: '#FEE2E2' },
  UNDETERMINED: { label: 'Belum Dapat Ditentukan', color: '#64748B', bgColor: '#F1F5F9' },
} as const;

export type PhaseCode = keyof typeof phases;
