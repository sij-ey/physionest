
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  platformApi,
  type PlatformUser,
  type PlatformOrganization,
  type PlatformMembershipRole,
  type Pagination,
} from '../../lib/platform-api';
import './UsersPage.css';

const clinicRoles: PlatformMembershipRole[] = [
  'OWNER',
  'CLINIC_ADMIN',
  'PHYSIOTHERAPIST',
  'ASSISTANT',
  'PATIENT',
];

const initialForm = {
  displayName: '',
  email: '',
  password: '',
  organizationId: '',
  role: 'PHYSIOTHERAPIST' as PlatformMembershipRole,
};

export default function UsersPage() {
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [organizations, setOrganizations] = useState<PlatformOrganization[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [organizationsLoading, setOrganizationsLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [error, setError] = useState('');
  const [organizationError, setOrganizationError] = useState('');
  const [message, setMessage] = useState('');

  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [form, setForm] = useState(initialForm);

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

  const loadOrganizations = useCallback(async () => {
    setOrganizationsLoading(true);
    setOrganizationError('');

    try {
      const result = await platformApi.getOrganizations(1, 100);
      setOrganizations(
        result.items.filter(organization => organization.status === 'ACTIVE'),
      );
      if (result.items.length === 0) {
        setOrganizationError(
          'No organizations are available. Create an organization before provisioning a user.',
        );
      }
    } catch (err) {
      setOrganizationError(
        err instanceof Error
          ? err.message
          : 'Unable to load organizations.',
      );
    } finally {
      setOrganizationsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    void loadOrganizations();
  }, [loadOrganizations]);

  function updateForm<K extends keyof typeof initialForm>(
    field: K,
    value: (typeof initialForm)[K],
  ) {
    setForm(current => ({
      ...current,
      [field]: value,
    }));
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (creating) return;

    if (!form.organizationId) {
      setError('Select an organization for this user.');
      return;
    }

    setCreating(true);
    setError('');
    setMessage('');

    try {
      await platformApi.createPlatformUser({
        displayName: form.displayName.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        organizationId: form.organizationId,
        role: form.role,
      });

      setForm(initialForm);
      setMessage(
        'User account created and assigned to the selected organization successfully.',
      );

      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create user account.',
      );
    } finally {
      setCreating(false);
    }
  }

  async function changeStatus(user: PlatformUser) {
    if (busyUserId) return;

    const nextStatus =
      user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';

    if (
      !window.confirm(
        `Are you sure you want to ${nextStatus.toLowerCase()} ${user.email || user.id}?`,
      )
    ) {
      return;
    }

    setBusyUserId(user.id);
    setError('');
    setMessage('');

    try {
      await platformApi.updateUserStatus(user.id, nextStatus);
      setMessage(`Account status updated to ${nextStatus}.`);
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Account update failed.',
      );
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
    ) {
      return;
    }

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
        <div className="platform-create-user-heading">
          <div>
            <h2>Create Clinic User</h2>
            <p>
              Create an account directly and assign it to an organization.
              No invitation email is required.
            </p>
          </div>
        </div>

        <form className="platform-create-user-form" onSubmit={createUser}>
          <div className="platform-user-form-field">
            <label htmlFor="new-user-name">Full name</label>
            <input
              id="new-user-name"
              type="text"
              value={form.displayName}
              onChange={event =>
                updateForm('displayName', event.target.value)
              }
              placeholder="Enter user's full name"
              maxLength={100}
              required
            />
          </div>

          <div className="platform-user-form-field">
            <label htmlFor="new-user-email">Email address</label>
            <input
              id="new-user-email"
              type="email"
              value={form.email}
              onChange={event => updateForm('email', event.target.value)}
              placeholder="user@example.com"
              maxLength={254}
              autoComplete="off"
              required
            />
          </div>

          <div className="platform-user-form-field">
            <label htmlFor="new-user-password">Temporary password</label>
            <input
              id="new-user-password"
              type="password"
              value={form.password}
              onChange={event =>
                updateForm('password', event.target.value)
              }
              placeholder="At least 12 characters"
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              required
            />
            <small>
              Use at least 12 characters, including uppercase, lowercase
              and a number.
            </small>
          </div>

          <div className="platform-user-form-field">
            <label htmlFor="new-user-organization">Organization</label>
            <select
              id="new-user-organization"
              value={form.organizationId}
              onChange={event =>
                updateForm('organizationId', event.target.value)
              }
              required
              disabled={organizationsLoading || organizations.length === 0}
            >
              <option value="">
                {organizationsLoading
                  ? 'Loading organizations...'
                  : 'Select an organization'}
              </option>

              {organizations.map(organization => (
                <option key={organization.id} value={organization.id}>
                  {organization.name} ({organization.status})
                </option>
              ))}
            </select>

            {organizationError && (
              <small className="platform-form-error">
                {organizationError}
              </small>
            )}
          </div>

          <div className="platform-user-form-field">
            <label htmlFor="new-user-role">Clinic role</label>
            <select
              id="new-user-role"
              value={form.role}
              onChange={event =>
                updateForm(
                  'role',
                  event.target.value as PlatformMembershipRole,
                )
              }
              required
            >
              {clinicRoles.map(role => (
                <option key={role} value={role}>
                  {role.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="platform-create-user-actions">
            <button
              type="submit"
              disabled={
                creating ||
                organizationsLoading ||
                organizations.length === 0
              }
            >
              {creating ? 'Creating account...' : 'Create User'}
            </button>
          </div>
        </form>

        <p className="platform-create-user-note">
          Share the temporary password securely with the user. They should
          change it after signing in. Do not send passwords through audit
          logs or ordinary email.
        </p>
      </section>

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
                      <span
                        className={`user-role ${user.platformRole.toLowerCase()}`}
                      >
                        {user.platformRole.replace('_', ' ')}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`user-status ${user.status.toLowerCase()}`}
                      >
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
