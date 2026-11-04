import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import RoleDashboard from '../components/RoleDashboard';
import PlatformAdminDashboard from '../components/PlatformAdminDashboard';
import './DashboardPage.css';

export default function DashboardPage() {
  const {
    appUser,
    organizations,
    logout,
    loading,
    error,
  } = useAuth();

  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (err) {
      console.error('Sign-out failed:', err);
      window.alert('Unable to sign out. Please try again.');
    }
  }

  if (loading) {
    return (
      <main className="dashboard page-loading" aria-live="polite">
        Loading your workspace…
      </main>
    );
  }

  if (!appUser) {
    return (
      <main className="dashboard">
        <h1>Workspace unavailable</h1>
        <p>
          Your account profile could not be loaded.
          Please sign in again.
        </p>
        <button
          type="button"
          onClick={() => navigate('/login', { replace: true })}
        >
          Back to login
        </button>
      </main>
    );
  }

  return (
    <main className="dashboard">
      <header className="dashboard-header">
        <div>
          <p className="dashboard-eyebrow">Physionest</p>

          <h1>
            Welcome
            {appUser.displayName
              ? `, ${appUser.displayName}`
              : ''}
          </h1>

          <p>
            Signed in as {appUser.email ?? 'your Physionest account'}.
          </p>
        </div>

        <button type="button" onClick={handleLogout}>
          Sign out
        </button>
      </header>

      {error && <p role="alert">{error}</p>}

      {appUser.platformRole === 'SUPER_ADMIN' && (
        <section className="platform-admin-section">
          <div className="platform-admin-heading">
            <div>
              <h2>Platform Administration</h2>
              <p>
                Manage organizations, platform users, and system-wide settings.
              </p>
            </div>

            <Link to="/platform" className="platform-admin-link">
              Open Platform Administration →
            </Link>
          </div>

          <PlatformAdminDashboard />
        </section>
      )}

      <section>
        <h2>Your organizations</h2>

        {organizations.length === 0 ? (
          <div className="dashboard-empty">
            <h3>No clinic membership found</h3>
            <p>
              Your account is active, but it is not currently
              linked to a clinic. Contact a clinic owner or
              administrator to obtain an invitation.
            </p>
          </div>
        ) : (
          <div className="organization-list">
            {organizations.map((membership) => (
              <article
                key={membership.membershipId}
                className="organization-card"
              >
                <h3>{membership.organization.name}</h3>

                <p>
                  Role: {membership.role.replaceAll('_', ' ')}
                </p>

                <p>Status: {membership.status}</p>

                {['OWNER', 'CLINIC_ADMIN'].includes(
                  membership.role
                ) && (
                  <Link
                    to={`/organizations/${membership.organization.id}/staff-invitations`}
                  >
                    Invite staff
                  </Link>
                )}

                <RoleDashboard
                  role={membership.role}
                  organizationId={membership.organization.id}
                  organizationName={membership.organization.name}
                />
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
