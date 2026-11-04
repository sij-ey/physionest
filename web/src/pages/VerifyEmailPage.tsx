import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  refreshEmailVerificationStatus,
  resendVerificationEmail,
} from '../lib/auth';

export default function VerifyEmailPage() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function resend() {
    setMessage('');
    setError('');
    setLoading(true);

    try {
      await resendVerificationEmail();
      setMessage('Verification email sent. Check your inbox.');
    } catch {
      setError(
        'Could not send the email. Please sign in again and retry.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function checkVerification() {
    setMessage('');
    setError('');
    setLoading(true);

    try {
      const verified = await refreshEmailVerificationStatus();

      if (verified) {
        setMessage(
          'Your email is verified. You can now continue to Physionest.',
        );
      } else {
        setError(
          'Your email is not verified yet. Open the link in your email first.',
        );
      }
    } catch {
      setError('Could not check verification status. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-container">
      <section className="auth-card">
        <h1>Verify your email</h1>
        <p>
          Check your inbox and follow the verification link before
          accessing protected Physionest features.
        </p>

        <button onClick={resend} disabled={loading}>
          Resend verification email
        </button>

        <button onClick={checkVerification} disabled={loading}>
          I've verified my email
        </button>

        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}

        <Link to="/login">Return to login</Link>
      </section>
    </main>
  );
}
