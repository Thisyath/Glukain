import { Navigate } from 'react-router-dom';
import { authApi } from '../api/auth';

export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const user = authApi.getCurrentUser();
  if (user?.role !== 'ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}
