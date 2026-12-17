import api from './client';

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  consent: boolean;
}

export interface LoginData {
  email: string;
  password: string;
}

export type UserRole = 'PATIENT' | 'ADMIN';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  isPremium: boolean;
  role?: UserRole;
}

export interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  user: AuthUser;
}

export interface Profile {
  id: string;
  name: string;
  email: string;
  timezone: string;
  emailVerifiedAt: string | null;
  createdAt: string;
  isPremium: boolean;
  premiumUntil: string | null;
  role?: UserRole;
}

export const authApi = {
  register: async (data: RegisterData) => {
    const { data: response } = await api.post('/auth/register', data);
    return response.data;
  },

  // Verifikasi sekaligus login: server mengirim access token dan cookie refresh.
  verifyEmail: async (email: string, code: string): Promise<AuthResponse> => {
    const { data: response } = await api.post('/auth/verify-email', { email, code });
    const authData = response.data;

    localStorage.setItem('access_token', authData.accessToken);
    localStorage.setItem('user', JSON.stringify(authData.user));

    return authData;
  },

  verifyResetCode: async (email: string, code: string) => {
    const { data: response } = await api.post('/auth/verify-reset-code', { email, code });
    return response.data;
  },

  login: async (data: LoginData): Promise<AuthResponse> => {
    const { data: response } = await api.post('/auth/login', data);
    const authData = response.data;

    localStorage.setItem('access_token', authData.accessToken);
    localStorage.setItem('user', JSON.stringify(authData.user));

    return authData;
  },

  logout: async () => {
    await api.post('/auth/logout');
    localStorage.removeItem('access_token');
    localStorage.removeItem('user');
  },

  deleteAccount: async () => {
    await api.delete('/auth/me');
    localStorage.removeItem('access_token');
    localStorage.removeItem('user');
  },

  // Respons netral — anti user enumeration
  resendVerification: async (email: string) => {
    const { data: response } = await api.post('/auth/resend-verification', { email });
    return response.data;
  },

  forgotPassword: async (email: string) => {
    const { data: response } = await api.post('/auth/forgot-password', { email });
    return response.data;
  },

  resetPassword: async (email: string, code: string, newPassword: string) => {
    const { data: response } = await api.post('/auth/reset-password', { email, code, newPassword });
    return response.data;
  },

  // Profil lengkap dari server
  getProfile: async (): Promise<Profile> => {
    const { data: response } = await api.get('/auth/me');
    return response.data;
  },

  updateProfile: async (payload: { name?: string; timezone?: string }): Promise<Profile> => {
    const { data: response } = await api.patch('/auth/me', payload);
    const profile: Profile = response.data;

    // Jaga nama di header tetap sama setelah disimpan.
    const current = authApi.getCurrentUser();
    if (current) {
      localStorage.setItem(
        'user',
        JSON.stringify({ ...current, name: profile.name, isPremium: profile.isPremium })
      );
    }

    return profile;
  },

  changePassword: async (currentPassword: string, newPassword: string) => {
    const { data: response } = await api.post('/auth/change-password', {
      currentPassword,
      newPassword,
    });
    return response.data;
  },

  // Get current user from localStorage
  getCurrentUser: (): AuthUser | null => {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  },

  // Perbarui status premium di state/session tanpa refresh halaman.
  setPremium: (isPremium: boolean) => {
    const current = authApi.getCurrentUser();
    if (current) {
      localStorage.setItem('user', JSON.stringify({ ...current, isPremium }));
    }
    window.dispatchEvent(new Event('auth-changed'));
  },

  refreshPremiumStatus: async (): Promise<boolean | null> => {
    try {
      const profile = await authApi.getProfile();
      const current = authApi.getCurrentUser();
      if (current) {
        localStorage.setItem(
          'user',
          JSON.stringify({ ...current, isPremium: profile.isPremium })
        );
      }
      window.dispatchEvent(new Event('auth-changed'));
      return profile.isPremium;
    } catch {
      return null;
    }
  },
};
