
import { Link } from 'react-router-dom';

export default function PlatformAdminDashboard() {
  return (
    <section>
      <h2>Platform administration</h2>
      <p>
        You have platform-level administrator privileges.
      </p>

      <div className="dashboard-actions">
        <article className="dashboard-action">
          <h3>Organizations</h3>
          <p>Manage and inspect registered clinics.</p>
          <Link to="/platform/organizations">Open organizations</Link>
        </article>

        <article className="dashboard-action">
          <h3>Users</h3>
          <p>Inspect platform user accounts and account status.</p>
          <Link to="/platform/users">Open users</Link>
        </article>

        <article className="dashboard-action">
          <h3>Platform access</h3>
          <p>Review platform administrator access.</p>
          <Link to="/platform/access">Open access management</Link>
        </article>
      </div>
    </section>
  );
}
