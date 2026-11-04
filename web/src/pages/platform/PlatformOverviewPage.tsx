
import { useEffect, useState } from 'react';
import { platformApi, type PlatformOverview } from '../../lib/platform-api';
import './PlatformOverviewPage.css';

export default function PlatformOverviewPage() {
  const [data, setData] = useState<PlatformOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    platformApi.getOverview()
      .then(result => {
        if (active) setData(result);
      })
      .catch(err => {
        if (active) setError(err.message || 'Unable to load overview.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) return <p>Loading platform overview...</p>;

  if (error) {
    return <div className="platform-error">{error}</div>;
  }

  if (!data) return <p>No overview data available.</p>;

  return (
    <div>
      <div className="platform-page-heading">
        <div>
          <h1>Platform Overview</h1>
          <p>Monitor organizations and accounts across Physionest.</p>
        </div>
      </div>

      <div className="platform-stats-grid">
        <StatCard
          label="Total organizations"
          value={data.organizations.total}
          detail="Registered clinics"
        />

        <StatCard
          label="Total users"
          value={data.users.total}
          detail="All platform accounts"
        />

        <StatCard
          label="Active users"
          value={data.users.active}
          detail="Accounts currently active"
        />

        <StatCard
          label="Suspended users"
          value={data.users.suspended}
          detail="Accounts restricted"
        />

        <StatCard
          label="Memberships"
          value={data.memberships.total}
          detail="Clinic-user relationships"
        />

        <StatCard
          label="Active memberships"
          value={data.memberships.active}
          detail="Currently active relationships"
        />
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: number;
  detail: string;
}) {
  return (
    <article className="platform-stat-card">
      <span>{label}</span>
      <strong>{value.toLocaleString()}</strong>
      <small>{detail}</small>
    </article>
  );
}
