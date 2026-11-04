import { type FormEvent, useState } from 'react';
import { useAuth } from '../auth/useAuth';
import {
  createStaffInvitation,
  type CreatedInvitation,
  type InvitableRole,
} from '../lib/invitations-api';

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
      <main>
        <h1>Invite staff</h1>
        <p>
          You need an active clinic owner or clinic administrator membership
          to invite staff.
        </p>
      </main>
    );
  }

  return (
    <main>
      <h1>Invite clinic staff</h1>
      <p>
        Invitations expire after seven days. Only invite people who should
        have access to this clinic.
      </p>

      <form onSubmit={handleSubmit}>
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

      {error && <p role="alert">{error}</p>}

      {result && (
        <section aria-live="polite">
          <h2>Invitation created</h2>
          <p>Email: {result.invitation.email}</p>
          <p>Role: {result.invitation.role}</p>
          <p>
            Expires: {new Date(result.invitation.expiresAt).toLocaleString()}
          </p>

          {invitationLink ? (
            <>
              <p>
                Development invitation link. Share it only with the intended
                recipient:
              </p>
              <input readOnly value={invitationLink} aria-label="Invitation link" />
              <button type="button" onClick={copyInvitationLink}>
                Copy invitation link
              </button>
            </>
          ) : (
            <p>
              The invitation was created. Email delivery must be configured
              to send the invitation link automatically.
            </p>
          )}
        </section>
      )}
    </main>
  );
}
