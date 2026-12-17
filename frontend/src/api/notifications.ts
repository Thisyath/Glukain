import api from './client';

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export const notificationsApi = {
  list: async (): Promise<NotificationItem[]> => {
    const { data: response } = await api.get('/notifications');
    return response?.data?.items ?? response?.items ?? [];
  },
};
