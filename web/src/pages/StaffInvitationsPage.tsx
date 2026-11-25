import { type FormEvent, useState } from 'react';
import { useAuth } from '../auth/useAuth';
import {
  createStaffInvitation,
  type CreatedInvitation,
  type InvitableRole,
} from '../lib/invitations-api';
import "./StaffInvitationsPage.css"

export default function StaffInvitationsPage() {
  const { organizations } = useAuth();

  const [organizationId, setOrganizationId] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<InvitableRole>('PHYSIOTHERAPIST');
  const [result, setResult] = useState<CreatedInvitation | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const permittedOrganizations = organizations.filter(
    (membership) =>
      membership.status === 'ACTIVE' &&
      ['OWNER', 'CLINIC_ADMIN'].includes(membership.role),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);

    try {
      const targetOrganization =
        organizationId || permittedOrganizations[0]?.organization.id;

      if (!targetOrganization) {
        throw new Error('You do not have a clinic where you can invite staff.');
      }

      const invitation = await createStaffInvitation(
        targetOrganization,
        email.trim().toLowerCase(),
        role,
      );

      setResult(invitation);
      setEmail('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not create invitation.',
      );
    } finally {
      setLoading(false);
    }
  }

  const invitationLink =
    result?.invitationToken && typeof window !== 'undefined'
      ? `${window.location.origin}/accept-invitation?token=${encodeURIComponent(result.invitationToken)}`
      : null;

  async function copyInvitationLink() {
    if (!invitationLink) return;

    try {
      await navigator.clipboard.writeText(invitationLink);
    } catch {
      setError('Could not copy automatically. Copy the link manually.');
    }
  }

  if (permittedOrganizations.length === 0) {
    return (
      <main className="staff-invitations-page">
        <section className="staff-invitations-empty">
          <span className="staff-invitations-eyebrow">
            Clinic management
          </span>
          <h1>Invite clinic staff</h1>
          <p>
            You need an active clinic owner or clinic administrator
            membership to invite staff.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="staff-invitations-page">
      <header className="staff-invitations-header">
      <span className="staff-invitations-eyebrow">
        Clinic management
      </span>
      <h1>Invite clinic staff</h1>
      <p>
        Invitations expire after seven days. Only invite people who should
        have access to this clinic.
      </p>
      </header>

      <section className="staff-invitations-form-panel">
      <h2>Staff invitation details</h2>
      <p className="staff-invitations-form-description">
        Enter the staff member's email and select their clinic role.
      </p>
      <form className="staff-invitations-form" onSubmit={handleSubmit}>
        {permittedOrganizations.length > 1 && (
          <label>
            Clinic
            <select
              value={organizationId}
              onChange={(event) => setOrganizationId(event.target.value)}
            >
              <option value="">Choose a clinic</option>
              {permittedOrganizations.map((membership) => (
                <option
                  key={membership.organization.id}
                  value={membership.organization.id}
                >
                  {membership.organization.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <label>
          Staff email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            maxLength={254}
            placeholder="therapist@example.com"
          />
        </label>

        <label>
          Role
          <select
            value={role}
            onChange={(event) =>
              setRole(event.target.value as InvitableRole)
            }
          >
            <option value="PHYSIOTHERAPIST">Physiotherapist</option>
            <option value="CLINIC_ADMIN">Clinic administrator</option>
            <option value="ASSISTANT">Assistant</option>
          </select>
        </label>

        <button type="submit" disabled={loading}>
          {loading ? 'Creating invitation…' : 'Create invitation'}
        </button>
      </form>
      </section>

      {error && <p className="staff-invitations-error" role="alert">{error}</p>}

      {result && (
        <section
          className="staff-invitation-result"
          aria-live="polite"
        >
          <div className="staff-invitation-result-header">
            <div>
              <span className="staff-invitation-success-label">
                Invitation successful
              </span>
              <h2>Invitation created</h2>
              <p>Your staff invitation is ready.</p>
            </div>
          </div>

          <div className="staff-invitation-details">
            <div>
              <span>Email address</span>
              <strong>{result.invitation.email}</strong>
            </div>

            <div>
              <span>Assigned role</span>
              <strong>{result.invitation.role}</strong>
            </div>

            <div>
              <span>Expiration date</span>
              <strong>
                {new Date(result.invitation.expiresAt).toLocaleString()}
              </strong>
            </div>
          </div>

          {invitationLink ? (
            <div className="staff-invitation-link">
              <label htmlFor="invitation-link">
                Invitation link
              </label>

              <p>
                Share this development invitation link only with the
                intended recipient.
              </p>

              <input
                id="invitation-link"
                readOnly
                value={invitationLink}
                aria-label="Invitation link"
              />

              <button type="button" onClick={copyInvitationLink}>
                Copy invitation link
              </button>
            </div>
          ) : (
            <p className="staff-invitation-email-notice">
              The invitation was created. Email delivery must be configured
              to send the invitation link automatically.
            </p>
          )}
        </section>
      )}
    </main>
  );
}
