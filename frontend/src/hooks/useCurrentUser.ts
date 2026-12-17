import { useEffect, useState } from 'react';
import { authApi, type AuthUser } from '../api/auth';

export function useCurrentUser(): AuthUser | null {
  const [user, setUser] = useState<AuthUser | null>(() => authApi.getCurrentUser());

  useEffect(() => {
    const update = () => setUser(authApi.getCurrentUser());
    window.addEventListener('auth-changed', update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('auth-changed', update);
      window.removeEventListener('storage', update);
    };
  }, []);

  return user;
}