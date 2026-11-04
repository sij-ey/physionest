
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth';

export default function PlatformAdminRoute() {
  const { appUser, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div style={{ padding: 30 }}>Verifying administrator access...</div>;
  }

  if (!appUser) {
    return (
      <Navigate
        to="/login"
        state={{ from: location }}
        replace
      />
    );
  }

  if (appUser.platformRole !== 'SUPER_ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
