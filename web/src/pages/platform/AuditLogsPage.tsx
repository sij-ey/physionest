import { useEffect, useState } from 'react';
import { auth } from '../../lib/firebase';
import { type Pagination } from '../../lib/platform-api';

interface AuditEvent {
  id: string;
  actorUserId: string;
  targetType: string;
  targetId: string;
  eventType: string;
  details: unknown;
  createdAt: string;
  actor: {
    id: string;
    email: string | null;
    displayName: string | null;
    platformRole: string;
  };
}

const API = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1'
).replace(/\/$/, '');

export default function AuditLogsPage() {
  const [items, setItems] = useState<AuditEvent[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [eventType, setEventType] = useState('');
  const [targetType, setTargetType] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

    useEffect(() => {
    let cancelled = false;

    async function fetchAuditLogs() {
        try {
        const user = auth.currentUser;

        if (!user) {
            throw new Error('Please sign in.');
        }

        const token = await user.getIdToken();

        const params = new URLSearchParams({
            page: String(page),
            limit: '20',
        });

        if (eventType) params.set('eventType', eventType);
        if (targetType) params.set('targetType', targetType);

        const response = await fetch(
            `${API}/platform/audit-logs?${params}`,
            {
            headers: {
                Authorization: `Bearer ${token}`,
            },
            },
        );

        if (!response.ok) {
            throw new Error(
            `Unable to load audit logs (${response.status}).`,
            );
        }

        const result = await response.json();

        if (!cancelled) {
            setItems(result.items);
            setPagination(result.pagination);
            setError('');
        }
        } catch (err) {
        if (!cancelled) {
            setError(
            err instanceof Error
                ? err.message
                : 'Unable to load audit logs.',
            );
        }
        } finally {
        if (!cancelled) {
            setLoading(false);
        }
        }
    }

    void fetchAuditLogs();

    return () => {
        cancelled = true;
    };
    }, [page, eventType, targetType]);


  return (
    <div>
      <div className="platform-page-heading">
        <div>
          <h1>Audit Logs</h1>
          <p>Review administrative actions across Physionest.</p>
        </div>
      </div>

      <section className="platform-users-panel">
        <div className="platform-users-toolbar">
          <select value={eventType} onChange={e => {
            setEventType(e.target.value);
            setPage(1);
          }}>
            <option value="">All event types</option>
            <option value="ORGANIZATION_CREATED">Organization created</option>
            <option value="ORGANIZATION_STATUS_CHANGED">Organization status changed</option>
            <option value="USER_STATUS_CHANGED">User status changed</option>
            <option value="PLATFORM_ROLE_CHANGED">Platform role changed</option>
            <option value="INVITATION_CREATED">Invitation created</option>
            <option value="INVITATION_ACCEPTED">Invitation accepted</option>
            <option value="INVITATION_REVOKED">Invitation revoked</option>
          </select>

          <select value={targetType} onChange={e => {
            setTargetType(e.target.value);
            setPage(1);
          }}>
            <option value="">All targets</option>
            <option value="Organization">Organization</option>
            <option value="User">User</option>
            <option value="Membership">Membership</option>
            <option value="OrganizationInvitation">Invitation</option>
          </select>
        </div>

        {error && <div className="platform-message error">{error}</div>}

        {loading ? <p>Loading audit events...</p> : (
          <div className="platform-users-table-wrapper">
            <table className="platform-users-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Administrator</th>
                  <th>Target</th>
                  <th>Details</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {items.map(event => (
                  <tr key={event.id}>
                    <td>{event.eventType.replaceAll('_', ' ')}</td>
                    <td>
                      <strong>{event.actor.displayName || 'Administrator'}</strong>
                      <small>{event.actor.email || event.actor.id}</small>
                    </td>
                    <td>{event.targetType}: {event.targetId}</td>
                    <td>
                      <pre className="audit-details">
                        {JSON.stringify(event.details, null, 2) || '—'}
                      </pre>
                    </td>
                    <td>{new Date(event.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination && (
          <div className="organization-pagination">
            <button disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}>
              Previous
            </button>
            <span>Page {pagination.page} of {pagination.totalPages}</span>
            <button disabled={page >= pagination.totalPages || loading} onClick={() => setPage(p => p + 1)}>
              Next
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
