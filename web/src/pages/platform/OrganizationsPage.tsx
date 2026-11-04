
import { type FormEvent, useEffect, useState } from 'react';
import {
  platformApi,
  type PlatformOrganization,
  type Pagination,
} from '../../lib/platform-api';
import './OrganizationsPage.css';

export default function OrganizationsPage() {
  const [organizations, setOrganizations] = useState<PlatformOrganization[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');

  // Load organizations whenever page or search changes.
  useEffect(() => {
    let cancelled = false;

    async function fetchOrganizations() {
      try {
        const result = await platformApi.getOrganizations(
          page,
          20,
          search,
        );

        if (!cancelled) {
          setOrganizations(result.items);
          setPagination(result.pagination);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load organizations.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchOrganizations();

    return () => {
      cancelled = true;
    };
  }, [page, search]);

  function generateSlug(value: string) {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (name.trim().length < 2 || slug.trim().length < 3) {
      setError('Enter a valid organization name and slug.');
      return;
    }

    setSaving(true);

    try {
      await platformApi.createOrganization({
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
      });

      setName('');
      setSlug('');
      setPage(1);
      setMessage('Organization created successfully.');

      // Refresh the current organization list.
      const result = await platformApi.getOrganizations(
        1,
        20,
        search,
      );

      setOrganizations(result.items);
      setPagination(result.pagination);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Organization creation failed.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(
    organization: PlatformOrganization,
  ) {
    const nextStatus =
      organization.status === 'ACTIVE'
        ? 'SUSPENDED'
        : 'ACTIVE';

    const confirmed = window.confirm(
      `Are you sure you want to ${nextStatus.toLowerCase()} ${organization.name}?`,
    );

    if (!confirmed) return;

    setError('');
    setMessage('');

    try {
      await platformApi.updateOrganizationStatus(
        organization.id,
        nextStatus,
      );

      setMessage(
        `${organization.name} is now ${nextStatus.toLowerCase()}.`,
      );

      // The effect automatically reloads when page/search changes,
      // so update the current list directly here.
      setOrganizations(current =>
        current.map(item =>
          item.id === organization.id
            ? { ...item, status: nextStatus }
            : item,
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Status update failed.',
      );
    }
  }

  return (
    <div className="organizations-page">
      <div className="platform-page-heading">
        <div>
          <h1>Organizations</h1>
          <p>
            Create and manage clinics registered on Physionest.
          </p>
        </div>
      </div>

      {error && (
        <div className="platform-message error">{error}</div>
      )}

      {message && (
        <div className="platform-message success">{message}</div>
      )}

      <section className="organization-create-panel">
        <h2>Create organization</h2>
        <p>
          Register a new clinic or healthcare organization.
        </p>

        <form
          onSubmit={handleCreate}
          className="organization-create-form"
        >
          <label>
            Organization name
            <input
              value={name}
              onChange={event => {
                setName(event.target.value);
                setSlug(generateSlug(event.target.value));
              }}
              placeholder="e.g. Physionest Kisumu Clinic"
              maxLength={120}
              required
            />
          </label>

          <label>
            Organization slug
            <input
              value={slug}
              onChange={event => setSlug(event.target.value)}
              placeholder="Physionest-kisumu"
              maxLength={60}
              required
            />
          </label>

          <button type="submit" disabled={saving}>
            {saving ? 'Creating...' : 'Create organization'}
          </button>
        </form>
      </section>

      <section className="organization-list-panel">
        <div className="organization-list-heading">
          <div>
            <h2>Registered organizations</h2>
            <p>{pagination?.total ?? 0} organizations</p>
          </div>

          <input
            value={search}
            onChange={event => {
              setSearch(event.target.value);
              setPage(1);
              setLoading(true);
            }}
            placeholder="Search organizations..."
            aria-label="Search organizations"
          />
        </div>

        {loading ? (
          <p>Loading organizations...</p>
        ) : organizations.length === 0 ? (
          <p>No organizations found.</p>
        ) : (
          <div className="organization-table-wrapper">
            <table className="organization-table">
              <thead>
                <tr>
                  <th>Organization</th>
                  <th>Slug</th>
                  <th>Members</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {organizations.map(organization => (
                  <tr key={organization.id}>
                    <td>
                      <strong>{organization.name}</strong>
                    </td>

                    <td>{organization.slug}</td>

                    <td>
                      {organization.membershipCount ?? 0}
                    </td>

                    <td>
                      <span
                        className={`organization-status ${organization.status.toLowerCase()}`}
                      >
                        {organization.status}
                      </span>
                    </td>

                    <td>
                      {new Date(
                        organization.createdAt,
                      ).toLocaleDateString()}
                    </td>

                    <td>
                      <button
                        className={
                          organization.status === 'ACTIVE'
                            ? 'organization-action suspend'
                            : 'organization-action activate'
                        }
                        onClick={() =>
                          void handleStatusChange(organization)
                        }
                      >
                        {organization.status === 'ACTIVE'
                          ? 'Suspend'
                          : 'Activate'}
                      </button>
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
              disabled={
                page >= pagination.totalPages || loading
              }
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
