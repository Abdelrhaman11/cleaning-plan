import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import FullPageSpinner from './FullPageSpinner';

/** Login page: an already signed-in admin is sent straight to the dashboard. */
export default function ProtectedAuthRoute() {
  const { isAuthenticated, isInitializing } = useAuth();

  if (isInitializing) return <FullPageSpinner />;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return <Outlet />;
}
