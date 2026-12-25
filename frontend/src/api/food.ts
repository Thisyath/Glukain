import api from './client';
import { appConfig } from '../config';

export type FoodVerdict = 'SAFE' | 'RISKY' | 'UNRECOGNIZED';

export interface FoodAnalysis {
  id: string;
  foodName: string | null;
  estSugarG: number | null;
  estCarbG: number | null;
  verdict: FoodVerdict;
  reason: string | null;
  createdAt: string;
}

export const foodApi = {
  analyze: async (photo: File): Promise<FoodAnalysis> => {
    const formData = new FormData();
    formData.append('photo', photo);

    const { data: response } = await api.post('/food/analyses', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: appConfig.foodAnalysisTimeoutMs,
    });
    return response.data;
  },

  list: async (limit: number = 10): Promise<FoodAnalysis[]> => {
    const { data: response } = await api.get('/food/analyses', { params: { limit } });
    return response.data;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/food/analyses/${id}`);
  },

  clear: async (): Promise<void> => {
    await api.delete('/food/analyses');
  },
};
