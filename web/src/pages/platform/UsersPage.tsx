
import { useCallback, useEffect, useState } from 'react';
import {
  platformApi,
  type PlatformUser,
  type Pagination,
} from '../../lib/platform-api';
import './UsersPage.css';

export default function UsersPage() {
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const result = await platformApi.getUsers(page, 20, search);
      setUsers(result.items);
      setPagination(result.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    let cancelled = false;

    async function fetchUsers() {
        try {
        const result = await platformApi.getUsers(page, 20, search);

        if (!cancelled) {
            setUsers(result.items);
            setPagination(result.pagination);
            setError('');
        }
        } catch (err) {
        if (!cancelled) {
            setError(
            err instanceof Error
                ? err.message
                : 'Unable to load users.',
            );
        }
        } finally {
        if (!cancelled) {
            setLoading(false);
        }
        }
    }

    void fetchUsers();

    return () => {
        cancelled = true;
    };
    }, [page, search]);

  async function changeStatus(user: PlatformUser) {
    if (busyUserId) return;

    const nextStatus =
      user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';

    if (
      !window.confirm(
        `Are you sure you want to ${nextStatus.toLowerCase()} ${user.email || user.id}?`,
      )
    ) return;

    setBusyUserId(user.id);
    setError('');
    setMessage('');

    try {
      await platformApi.updateUserStatus(user.id, nextStatus);
      setMessage(`Account status updated to ${nextStatus}.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account update failed.');
    } finally {
      setBusyUserId(null);
    }
  }

  async function changeRole(user: PlatformUser) {
    if (busyUserId) return;

    const nextRole =
      user.platformRole === 'SUPER_ADMIN' ? 'USER' : 'SUPER_ADMIN';

    if (
      !window.confirm(
        `Are you sure you want to change ${user.email || user.id} to ${nextRole}?`,
      )
    ) return;

    setBusyUserId(user.id);
    setError('');
    setMessage('');

    try {
      await platformApi.updatePlatformRole(user.id, nextRole);
      setMessage(`Platform role updated to ${nextRole}.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role update failed.');
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div className="platform-users-page">
      <div className="platform-page-heading">
        <div>
          <h1>Platform Users</h1>
          <p>Manage accounts and platform-level privileges.</p>
        </div>
      </div>

      {error && <div className="platform-message error">{error}</div>}
      {message && <div className="platform-message success">{message}</div>}

      <section className="platform-users-panel">
        <div className="platform-users-toolbar">
          <div>
            <h2>Registered users</h2>
            <p>{pagination?.total ?? 0} accounts</p>
          </div>

          <input
            type="search"
            value={search}
            onChange={event => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search by name or email..."
            aria-label="Search users"
          />
        </div>

        {loading ? (
          <p>Loading users...</p>
        ) : users.length === 0 ? (
          <p>No users found.</p>
        ) : (
          <div className="platform-users-table-wrapper">
            <table className="platform-users-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Platform role</th>
                  <th>Account status</th>
                  <th>Memberships</th>
                  <th>Registered</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {users.map(user => (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.displayName || 'Unnamed user'}</strong>
                      <small>{user.email || 'No email address'}</small>
                    </td>

                    <td>
                      <span className={`user-role ${user.platformRole.toLowerCase()}`}>
                        {user.platformRole.replace('_', ' ')}
                      </span>
                    </td>

                    <td>
                      <span className={`user-status ${user.status.toLowerCase()}`}>
                        {user.status}
                      </span>
                    </td>

                    <td>{user.membershipCount ?? 0}</td>

                    <td>
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>

                    <td>
                      <div className="user-actions">
                        <button
                          disabled={busyUserId !== null}
                          onClick={() => void changeStatus(user)}
                        >
                          {busyUserId === user.id
                            ? 'Saving...'
                            : user.status === 'ACTIVE'
                              ? 'Suspend'
                              : 'Activate'}
                        </button>

                        <button
                          disabled={busyUserId !== null}
                          className="role-action"
                          onClick={() => void changeRole(user)}
                        >
                          {user.platformRole === 'SUPER_ADMIN'
                            ? 'Demote'
                            : 'Promote'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="organization-pagination">
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage(value => value - 1)}
            >
              Previous
            </button>

            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>

            <button
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage(value => value + 1)}
            >
              Next
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
