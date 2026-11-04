
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import './PlatformAdminLayout.css';

export default function PlatformAdminLayout() {
  const { appUser, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="platform-shell">
      <aside className="platform-sidebar">
        <div className="platform-brand">
          <div className="platform-brand-icon">OF</div>
          <div>
            <strong>Physionest</strong>
            <span>Platform Console</span>
          </div>
        </div>

        <div className="platform-nav-label">ADMINISTRATION</div>

        <nav className="platform-nav">
          <NavLink to="/platform" end>
            <span>▦</span> Overview
          </NavLink>

          <NavLink to="/platform/organizations">
            <span>▣</span> Organizations
          </NavLink>

          <NavLink to="/platform/users">
            <span>♙</span> Users
          </NavLink>
          <NavLink to="/platform/memberships">
            <span>♧</span> Memberships
          </NavLink>

          <NavLink to="/platform/invitations">
            <span>✉</span> Invitations
          </NavLink>

          <NavLink to="/platform/audit-logs">
            <span>▤</span> Audit Logs
          </NavLink>
        </nav>
        <div className="platform-sidebar-footer">
          <span className="platform-admin-label">SUPER ADMIN</span>
          <strong>{appUser?.displayName || appUser?.email}</strong>
          <button onClick={handleLogout}>Sign out</button>
        </div>
      </aside>

      <main className="platform-main">
        <header className="platform-topbar">
          <div>
            <strong>Platform Administration</strong>
            <span>Manage the Physionest platform</span>
          </div>
          <div className="platform-user-indicator">
            <span className="platform-online-dot" />
            Administrator
          </div>
        </header>

        <section className="platform-content">
          <Outlet />
        </section>
      </main>
    </div>
  );
}
