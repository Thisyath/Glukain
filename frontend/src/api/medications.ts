import api from './client';

export interface MedicationItem {
  id: string;
  name: string;
  dose: string;
  isActive: boolean;
  source: 'MANUAL' | 'OCR';
  createdAt: string;
  times: string[];
}

export interface TodayDose {
  logId: string;
  medicationId: string;
  medicationName: string;
  dose: string;
  scheduledFor: string;
  /** Jam jadwal (HH:MM) apa adanya, tanpa konversi zona waktu. */
  time: string;
  status: 'PENDING' | 'CONFIRMED' | 'MISSED';
  confirmedAt?: string | null;
}

export interface MedicationOverview {
  medications: MedicationItem[];
  today: TodayDose[];
  weekly: { total: number; confirmed: number };
}

export interface MedicationPayload {
  name: string;
  dose: string;
  times: string[];
}

export const medicationsApi = {
  getOverview: async (): Promise<MedicationOverview> => {
    const { data: response } = await api.get('/medications');
    return response.data;
  },

  create: async (payload: MedicationPayload) => {
    const { data: response } = await api.post('/medications', payload);
    return response.data;
  },

  update: async (
    id: string,
    payload: Partial<MedicationPayload> & { isActive?: boolean }
  ) => {
    const { data: response } = await api.patch(`/medications/${id}`, payload);
    return response.data;
  },

  remove: async (id: string) => {
    await api.delete(`/medications/${id}`);
  },

  setLogStatus: async (logId: string, status: 'CONFIRMED' | 'PENDING') => {
    const { data: response } = await api.patch(`/medications/logs/${logId}`, { status });
    return response.data;
  },
};
