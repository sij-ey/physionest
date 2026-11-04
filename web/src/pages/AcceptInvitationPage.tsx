
import { type FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { acceptStaffInvitation } from '../lib/invitations-api';
import { useAuth } from '../auth/useAuth';

export default function AcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get('token') ?? '';

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const {
    firebaseUser,
    loading: authLoading,
    refreshProfile,
  } = useAuth();

  async function handleAccept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!firebaseUser) {
      setError('Sign in with the invited email account before accepting.');
      return;
    }

    if (!token) {
      setError('The invitation link does not contain a valid token.');
      return;
    }

    if (!firebaseUser.emailVerified) {
      setError('Verify your email address before accepting this invitation.');
      return;
    }

    setLoading(true);

    try {
      await acceptStaffInvitation(token);
      await refreshProfile();

      setMessage('Invitation accepted successfully.');

      navigate('/dashboard', {
        replace: true,
        state: { invitationAccepted: true },
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not accept the invitation.',
      );
    } finally {
      setLoading(false);
    }
  }

  if (authLoading) {
    return <main>Checking your account...</main>;
  }

  if (!firebaseUser) {
    return (
      <main>
        <h1>Accept clinic invitation</h1>

        <p>
          Please sign in with the email address that received the invitation.
        </p>

        <Link
          to={`/login?returnTo=${encodeURIComponent(
            window.location.pathname + window.location.search,
          )}`}
        >
          Sign in
        </Link>
      </main>
    );
  }

  return (
    <main>
      <h1>Accept clinic invitation</h1>

      <p>
        Signed in as <strong>{firebaseUser.email}</strong>
      </p>

      <form onSubmit={handleAccept}>
        <button
          type="submit"
          disabled={loading || !token || !firebaseUser}
        >
          {loading ? 'Accepting invitation…' : 'Accept invitation'}
        </button>
      </form>

      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
