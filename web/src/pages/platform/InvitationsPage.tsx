
import { useEffect, useState } from 'react';
import { auth } from '../../lib/firebase';
import { type Pagination } from '../../lib/platform-api';

interface Invitation {
  id: string;
  email: string;
  role: string;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  createdAt: string;
  expiresAt: string;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  invitedBy: {
    id: string;
    email: string | null;
    displayName: string | null;
  };
}

const API = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1'
).replace(/\/$/, '');

export default function InvitationsPage() {
  const [items, setItems] = useState<Invitation[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
    useEffect(() => {
    let cancelled = false;

    async function fetchInvitations() {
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

        if (search.trim()) params.set('search', search.trim());
        if (status) params.set('status', status);

        const response = await fetch(
            `${API}/platform/invitations?${params}`,
            {
            headers: {
                Authorization: `Bearer ${token}`,
            },
            },
        );

        if (!response.ok) {
            throw new Error(
            `Unable to load invitations (${response.status}).`,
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
                : 'Unable to load invitations.',
            );
        }
        } finally {
        if (!cancelled) {
            setLoading(false);
        }
        }
    }

    void fetchInvitations();

    return () => {
        cancelled = true;
    };
    }, [page, search, status]);

  return (
    <div>
      <div className="platform-page-heading">
        <div>
          <h1>Staff Invitations</h1>
          <p>Monitor staff invitations issued by Physionest organizations.</p>
        </div>
      </div>

      <section className="platform-users-panel">
        <div className="platform-users-toolbar">
          <input
            value={search}
            placeholder="Search invitation email..."
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <select value={status} onChange={e => {
            setStatus(e.target.value);
            setPage(1);
          }}>
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="EXPIRED">Expired</option>
            <option value="REVOKED">Revoked</option>
          </select>
        </div>

        {error && <div className="platform-message error">{error}</div>}

        {loading ? <p>Loading invitations...</p> : items.length === 0 ? (
          <p>No invitations found.</p>
        ) : (
          <div className="platform-users-table-wrapper">
            <table className="platform-users-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Organization</th>
                  <th>Invited role</th>
                  <th>Status</th>
                  <th>Invited by</th>
                  <th>Expires</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr key={item.id}>
                    <td>{item.email}</td>
                    <td>{item.organization.name}</td>
                    <td>{item.role.replace('_', ' ')}</td>
                    <td>{item.status}</td>
                    <td>
                      {item.invitedBy.displayName || item.invitedBy.email || 'Unknown'}
                    </td>
                    <td>{new Date(item.expiresAt).toLocaleDateString()}</td>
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
