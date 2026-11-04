
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import { auth } from '../../lib/firebase';
import {
  platformApi,
  type Pagination,
  type PlatformOrganization,
  type PlatformMembershipRole,
} from '../../lib/platform-api';

interface Membership {
  id: string;
  role: PlatformMembershipRole;
  status: 'ACTIVE' | 'INVITED' | 'SUSPENDED';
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

type ClinicRole = 'OWNER' | 'CLINIC_ADMIN';

const API = (
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000/api/v1'
).replace(/\/$/, '');

const ROLE_OPTIONS: { value: PlatformMembershipRole; label: string }[] = [
  { value: 'OWNER', label: 'Owner' },
  { value: 'CLINIC_ADMIN', label: 'Clinic administrator' },
  { value: 'PHYSIOTHERAPIST', label: 'Physiotherapist' },
  { value: 'ASSISTANT', label: 'Assistant' },
  { value: 'PATIENT', label: 'Patient' },
];

export default function MembershipsPage() {
  const [items, setItems] = useState<Membership[]>([]);
  const [organizations, setOrganizations] = useState<PlatformOrganization[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);

  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [selectedOrganization, setSelectedOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [newRole, setNewRole] = useState<ClinicRole>('OWNER');

  const [loading, setLoading] = useState(true);
  const [organizationsLoading, setOrganizationsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');

  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [busyMembershipId, setBusyMembershipId] = useState<string | null>(null);

  const [refreshKey, setRefreshKey] = useState(0);

  // Load organizations for the assignment selector.
  useEffect(() => {
    let cancelled = false;

    async function fetchOrganizations() {
      try {
        const result = await platformApi.getOrganizations(1, 100);

        if (!cancelled) {
          setOrganizations(result.items);

          if (result.items.length > 0) {
            setSelectedOrganization(current =>
              current || result.items[0].id,
            );
          }
        }
      } catch (err) {
        if (!cancelled) {
          setFormError(
            err instanceof Error
              ? err.message
              : 'Unable to load organizations.',
          );
        }
      } finally {
        if (!cancelled) {
          setOrganizationsLoading(false);
        }
      }
    }

    void fetchOrganizations();

    return () => {
      cancelled = true;
    };
  }, []);

  // Load memberships and refresh after successful changes.
  const fetchMemberships = useCallback(async () => {
    try {
      setLoading(true);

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
        const result = await response.json().catch(() => null);

        throw new Error(
          result?.message || `Unable to load memberships (${response.status}).`,
        );
      }

      const result = await response.json();

      setItems(result.items);
      setPagination(result.pagination);
      setError('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load memberships.',
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, role, status]);

  useEffect(() => {
    void fetchMemberships();
  }, [fetchMemberships, refreshKey]);

  // Assign an existing user to a clinic.
  async function handleAssignMembership(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setFormError('');
    setSuccess('');

    if (!selectedOrganization) {
      setFormError('Please select an organization.');
      return;
    }

    if (!email.trim()) {
      setFormError('Please enter the user\'s email address.');
      return;
    }

    try {
      setSubmitting(true);

      await platformApi.assignMembership(selectedOrganization, {
        email: email.trim().toLowerCase(),
        role: newRole,
      });

      setSuccess(
        `${email.trim()} was successfully assigned as ${newRole.replace('_', ' ')}.`,
      );

      setEmail('');
      setNewRole('OWNER');

      setPage(1);
      setSearch('');
      setRole('');
      setStatus('');
      setRefreshKey(current => current + 1);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to assign clinic membership.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  // Change a member's clinic role.
  async function handleRoleChange(
    membership: Membership,
    newMembershipRole: PlatformMembershipRole,
  ) {
    if (newMembershipRole === membership.role) return;

    const confirmed = window.confirm(
      `Change ${membership.user.email || 'this member'}'s role in ${membership.organization.name} from ${membership.role} to ${newMembershipRole}?`,
    );

    if (!confirmed) return;

    setActionError('');
    setActionSuccess('');
    setBusyMembershipId(membership.id);

    try {
      await platformApi.updateMembershipRole(
        membership.id,
        newMembershipRole,
      );

      setActionSuccess(
        `${membership.user.email || 'Member'}'s role was changed to ${newMembershipRole.replace('_', ' ')}.`,
      );

      setRefreshKey(current => current + 1);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to update membership role.',
      );
    } finally {
      setBusyMembershipId(null);
    }
  }

  // Suspend or reactivate a clinic membership.
  async function handleMembershipStatusChange(membership: Membership) {
    const nextStatus =
      membership.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';

    const action = nextStatus === 'SUSPENDED' ? 'suspend' : 'reactivate';

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${membership.user.email || 'this member'}'s access to ${membership.organization.name}?`,
    );

    if (!confirmed) return;

    setActionError('');
    setActionSuccess('');
    setBusyMembershipId(membership.id);

    try {
      await platformApi.updateMembershipStatus(
        membership.id,
        nextStatus,
      );

      setActionSuccess(
        `${membership.user.email || 'Member'}'s membership was ${nextStatus.toLowerCase()}.`,
      );

      setRefreshKey(current => current + 1);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to update membership status.',
      );
    } finally {
      setBusyMembershipId(null);
    }
  }

  return (
    <div>
      <div className="platform-page-heading">
        <div>
          <h1>Clinic Memberships</h1>
          <p>
            Manage user roles and access relationships across organizations.
          </p>
        </div>
      </div>

      {/* Membership assignment */}
      <section className="platform-users-panel">
        <div>
          <h2>Assign a clinic administrator</h2>
          <p>
            Add an existing registered user to a clinic as its owner or
            clinic administrator.
          </p>
        </div>

        <form
          onSubmit={handleAssignMembership}
          className="platform-membership-assignment"
        >
          <div className="platform-users-toolbar">
            <select
              value={selectedOrganization}
              onChange={event => setSelectedOrganization(event.target.value)}
              disabled={organizationsLoading || submitting}
              required
            >
              <option value="">
                {organizationsLoading
                  ? 'Loading organizations...'
                  : 'Select organization'}
              </option>

              {organizations.map(organization => (
                <option key={organization.id} value={organization.id}>
                  {organization.name}
                </option>
              ))}
            </select>

            <input
              type="email"
              value={email}
              onChange={event => setEmail(event.target.value)}
              placeholder="Registered user's email"
              required
              disabled={submitting}
            />

            <select
              value={newRole}
              onChange={event =>
                setNewRole(event.target.value as ClinicRole)
              }
              disabled={submitting}
            >
              <option value="OWNER">Clinic owner</option>
              <option value="CLINIC_ADMIN">Clinic administrator</option>
            </select>

            <button
              type="submit"
              disabled={
                submitting ||
                organizationsLoading ||
                organizations.length === 0
              }
            >
              {submitting ? 'Assigning...' : 'Assign membership'}
            </button>
          </div>

          {formError && (
            <div className="platform-message error">{formError}</div>
          )}

          {success && (
            <div className="platform-message success">{success}</div>
          )}

          <small>
            The user must already have a registered, active account.
            Duplicate memberships are not created.
          </small>
        </form>
      </section>

      {/* Membership listing and lifecycle management */}
      <section className="platform-users-panel">
        <div>
          <h2>Membership directory</h2>
          <p>
            Update clinic roles, suspend access or reactivate memberships.
          </p>
        </div>

        <div className="platform-users-toolbar">
          <input
            value={search}
            placeholder="Search user or organization..."
            onChange={event => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />

          <select
            value={role}
            onChange={event => {
              setRole(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All roles</option>
            {ROLE_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={event => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INVITED">Invited</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>

        {actionError && (
          <div className="platform-message error">{actionError}</div>
        )}

        {actionSuccess && (
          <div className="platform-message success">{actionSuccess}</div>
        )}

        {error && (
          <div className="platform-message error">{error}</div>
        )}

        {loading ? (
          <p>Loading memberships...</p>
        ) : (
          <div className="platform-users-table-wrapper">
            <table className="platform-users-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Organization</th>
                  <th>Clinic role</th>
                  <th>Membership status</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No memberships found.</td>
                  </tr>
                ) : (
                  items.map(item => {
                    const busy = busyMembershipId === item.id;

                    return (
                      <tr key={item.id}>
                        <td>
                          <strong>
                            {item.user.displayName || 'Unnamed user'}
                          </strong>
                          <small>{item.user.email || 'No email'}</small>
                        </td>

                        <td>
                          <strong>{item.organization.name}</strong>
                          <small>{item.organization.slug}</small>
                        </td>

                        <td>
                          <select
                            value={item.role}
                            disabled={busy || item.status === 'INVITED'}
                            aria-label={`Change role for ${item.user.email || 'member'}`}
                            onChange={event =>
                              void handleRoleChange(
                                item,
                                event.target.value as PlatformMembershipRole,
                              )
                            }
                          >
                            {ROLE_OPTIONS.map(option => (
                              <option
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td>{item.status}</td>

                        <td>
                          {new Date(item.createdAt).toLocaleDateString()}
                        </td>

                        <td>
                          {item.status === 'INVITED' ? (
                            <span>Invitation pending</span>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleMembershipStatusChange(item)
                              }
                            >
                              {busy
                                ? 'Updating...'
                                : item.status === 'ACTIVE'
                                  ? 'Suspend'
                                  : 'Reactivate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {pagination && (
          <div className="organization-pagination">
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage(current => current - 1)}
            >
              Previous
            </button>

            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>

            <button
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage(current => current + 1)}
            >
              Next
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
