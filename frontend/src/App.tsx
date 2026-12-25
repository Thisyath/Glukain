import { Routes, Route, Navigate } from 'react-router-dom';
import { authApi } from './api/auth';
import LandingPage from './pages/LandingPage';
import NotFoundPage from './pages/NotFoundPage';
import PrivacyPage from './pages/PrivacyPage';
import OnboardingPage from './pages/OnboardingPage';
import RegisterPage from './pages/RegisterPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import DashboardPage from './pages/DashboardPage';
import UploadDocumentPage from './pages/UploadDocumentPage';
import ProcessingPage from './pages/ProcessingPage';
import ConfirmExtractionPage from './pages/ConfirmExtractionPage';
import RecommendationsPage from './pages/RecommendationsPage';
import HistoryPage from './pages/HistoryPage';
import MedicationsPage from './pages/MedicationsPage';
import FoodScanPage from './pages/FoodScanPage';
import ChatbotPage from './pages/ChatbotPage';
import ProfilePage from './pages/ProfilePage';
import PremiumPage from './pages/PremiumPage';
import NotificationsPage from './pages/NotificationsPage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminUserDetailPage from './pages/AdminUserDetailPage';
import AdminLogsPage from './pages/AdminLogsPage';
import Layout from './components/Layout';
import AdminGuard from './components/AdminGuard';

function App() {
  const user = authApi.getCurrentUser();

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/register" element={user ? <Navigate to={user.role === 'ADMIN' ? '/admin/users' : '/dashboard'} /> : <RegisterPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/login" element={user ? <Navigate to={user.role === 'ADMIN' ? '/admin/users' : '/dashboard'} /> : <LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Protected routes */}
      <Route element={<Layout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/upload" element={<UploadDocumentPage />} />
        <Route path="/processing/:documentId" element={<ProcessingPage />} />
        <Route path="/confirm/:documentId" element={<ConfirmExtractionPage />} />
        <Route path="/recommendations" element={<RecommendationsPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/medications" element={<MedicationsPage />} />
        <Route path="/food" element={<FoodScanPage />} />
        <Route path="/chat" element={<ChatbotPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/premium" element={<PremiumPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/admin/users" element={<AdminGuard><AdminUsersPage /></AdminGuard>} />
        <Route path="/admin/users/:id" element={<AdminGuard><AdminUserDetailPage /></AdminGuard>} />
        <Route path="/admin/logs" element={<AdminGuard><AdminLogsPage /></AdminGuard>} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
