import api from './client';

function normalizePaginated<T>(payload: any, page: number, limit: number): Paginated<T> {
  if (Array.isArray(payload)) {
    return { items: payload as T[], page, limit, total: payload.length };
  }
  const items = (payload?.items ?? payload?.data ?? []) as T[];
  return {
    items,
    page: payload?.page ?? page,
    limit: payload?.limit ?? limit,
    total: payload?.total ?? items.length,
  };
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  emailVerifiedAt: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  documentCount: number;
  subscriptionStatus: 'FREE' | 'PREMIUM' | string;
}

export interface AdminUserDetail extends AdminUserSummary {
  activeUntil: string | null;
  failedLoginCount: number;
  lockedUntil: string | null;
  timezone?: string;
}

export interface ExtractionFailure {
  id: string;
  userId: string;
  originalName: string;
  status: string;
  errorMessage: string | null;
  uploadedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string | null;
  targetId: string | null;
  action: string;
  reason: string | null;
  createdAt: string;
  meta?: any;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}

export const adminApi = {
  listUsers: async (query = '', page = 1, limit = 20): Promise<Paginated<AdminUserSummary>> => {
    const { data: response } = await api.get('/admin/users', {
      params: { query, page, limit },
    });
    return normalizePaginated<AdminUserSummary>(response.data, page, limit);
  },

  getUser: async (id: string): Promise<AdminUserDetail> => {
    const { data: response } = await api.get(`/admin/users/${id}`);
    return response.data;
  },

  unlock: async (id: string, reason: string) => {
    await api.post(`/admin/users/${id}/unlock`, { reason });
  },

  resendVerification: async (id: string, reason: string) => {
    await api.post(`/admin/users/${id}/resend-verification`, { reason });
  },

  passwordReset: async (id: string, reason: string) => {
    await api.post(`/admin/users/${id}/password-reset`, { reason });
  },

  updateSubscription: async (
    id: string,
    payload: { action: 'EXTEND' | 'CANCEL'; days?: number; orderId?: string; reason: string }
  ) => {
    const { data: response } = await api.patch(`/admin/users/${id}/subscription`, payload);
    return response.data;
  },

  deleteUser: async (id: string, confirmEmail: string, reason: string) => {
    await api.delete(`/admin/users/${id}`, { data: { confirmEmail, reason } });
  },

  extractionFailures: async (page = 1, limit = 20): Promise<Paginated<ExtractionFailure>> => {
    const { data: response } = await api.get('/admin/extraction-failures', {
      params: { page, limit },
    });
    return normalizePaginated<ExtractionFailure>(response.data, page, limit);
  },

  auditLogs: async (params: {
    actorId?: string;
    targetId?: string;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<Paginated<AuditLogEntry>> => {
    const { data: response } = await api.get('/admin/audit-logs', { params });
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    return normalizePaginated<AuditLogEntry>(response.data, page, limit);
  },
};
