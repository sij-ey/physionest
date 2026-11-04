import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute() {
  const { firebaseUser, appUser, loading, error } = useAuth();
  const location = useLocation();

  if (loading) {
    return <main className="page-loading">Loading your Physionest account…</main>;
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!appUser || error) {
    return (
      <main className="page-loading">
        <h1>Unable to verify your account</h1>
        <p>{error ?? 'Your account profile could not be loaded.'}</p>
        <p>Please sign out and sign in again, or contact your administrator.</p>
      </main>
    );
  }

  return <Outlet />;
}