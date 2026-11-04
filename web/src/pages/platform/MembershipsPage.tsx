
import { useEffect, useState } from 'react';
import { auth } from '../../lib/firebase';
import { type Pagination } from '../../lib/platform-api';

interface Membership {
  id: string;
  role: string;
  status: string;
  createdAt: string;
  user: {
    id: string;
    email: string | null;
    displayName: string | null;
    status: string;
  };
  organization: {
    id: string;
    name: string;
    slug: string;
  };
}

const API = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1'
).replace(/\/$/, '');

export default function MembershipsPage() {
  const [items, setItems] = useState<Membership[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  
    useEffect(() => {
    let cancelled = false;

    async function fetchMemberships() {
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
        if (role) params.set('role', role);
        if (status) params.set('status', status);

        const response = await fetch(
            `${API}/platform/memberships?${params}`,
            {
            headers: {
                Authorization: `Bearer ${token}`,
            },
            },
        );

        if (!response.ok) {
            throw new Error(
            `Unable to load memberships (${response.status}).`,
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
                : 'Unable to load memberships.',
            );
        }
        } finally {
        if (!cancelled) {
            setLoading(false);
        }
        }
    }

    void fetchMemberships();

    return () => {
        cancelled = true;
    };
    }, [page, search, role, status]);

  return (
    <div>
      <div className="platform-page-heading">
        <div>
          <h1>Clinic Memberships</h1>
          <p>View user roles and access relationships across organizations.</p>
        </div>
      </div>

      <section className="platform-users-panel">
        <div className="platform-users-toolbar">
          <input
            value={search}
            placeholder="Search user or organization..."
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <select value={role} onChange={e => {
            setRole(e.target.value);
            setPage(1);
          }}>
            <option value="">All roles</option>
            <option value="OWNER">Owner</option>
            <option value="CLINIC_ADMIN">Clinic administrator</option>
            <option value="PHYSIOTHERAPIST">Physiotherapist</option>
            <option value="ASSISTANT">Assistant</option>
            <option value="PATIENT">Patient</option>
          </select>

          <select value={status} onChange={e => {
            setStatus(e.target.value);
            setPage(1);
          }}>
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INVITED">Invited</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>

        {error && <div className="platform-message error">{error}</div>}
        {loading ? <p>Loading memberships...</p> : (
          <div className="platform-users-table-wrapper">
            <table className="platform-users-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Organization</th>
                  <th>Clinic role</th>
                  <th>Membership status</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.user.displayName || 'Unnamed user'}</strong>
                      <small>{item.user.email || 'No email'}</small>
                    </td>
                    <td>
                      <strong>{item.organization.name}</strong>
                      <small>{item.organization.slug}</small>
                    </td>
                    <td>{item.role.replace('_', ' ')}</td>
                    <td>{item.status}</td>
                    <td>{new Date(item.createdAt).toLocaleDateString()}</td>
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
