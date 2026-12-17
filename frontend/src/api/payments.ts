import api from './client';

export interface CheckoutResult {
  orderId: string;
  token: string;
  redirectUrl: string;
}

export interface SubscriptionStatus {
  id: string;
  orderId: string;
  amount: number;
  status: string;
  paidAt: string | null;
  activeUntil: string | null;
}

export interface PaymentConfig {
  clientKey: string;
  isProduction: boolean;
}

export const paymentsApi = {
  config: async (): Promise<PaymentConfig> => {
    const { data: response } = await api.get('/payments/config');
    return response.data;
  },
  checkout: async (amount?: number): Promise<CheckoutResult> => {
    const { data: response } = await api.post('/payments/checkout', { amount });
    return response.data;
  },
  status: async (): Promise<SubscriptionStatus | null> => {
    const { data: response } = await api.get('/payments/status');
    return response.data ?? null;
  },
  verify: async (orderId: string): Promise<void> => {
    await api.post('/payments/verify', { orderId });
  },
};