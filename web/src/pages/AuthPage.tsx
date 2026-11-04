import { type FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams, } from 'react-router-dom';
import { FirebaseError } from 'firebase/app';
import { loginUser, registerUser } from '../lib/auth';
import './AuthPage.css';

type AuthMode = 'login' | 'register';

export default function AuthPage() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchParams] = useSearchParams();

  const navigate = useNavigate();

  const requestedReturnTo = searchParams.get('returnTo');
  const returnTo =
  requestedReturnTo?.startsWith('/') &&
  !requestedReturnTo.startsWith('//') &&
  !requestedReturnTo.startsWith('/\\')
    ? requestedReturnTo
    : '/dashboard';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'register') {
        await registerUser(displayName, email, password);
      } else {
        await loginUser(email, password);
      }

      navigate(returnTo, { replace: true });
    } catch (err) {
      if (err instanceof FirebaseError) {
        switch (err.code) {
          case 'auth/email-already-in-use':
            setError('An account already exists for this email.');
            break;
          case 'auth/invalid-credential':
          case 'auth/wrong-password':
          case 'auth/user-not-found':
            setError('The email or password is incorrect.');
            break;
          case 'auth/weak-password':
            setError('Choose a stronger password.');
            break;
          case 'auth/invalid-email':
            setError('Enter a valid email address.');
            break;
          case 'auth/too-many-requests':
            setError('Too many attempts. Please try again later.');
            break;
          default:
            setError('Authentication failed. Please try again.');
        }
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to complete your request.',
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <h1>Physionest</h1>
        <p>Your physiotherapy care platform</p>

        <div className="auth-tabs">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            aria-pressed={mode === 'login'}
          >
            Login
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            aria-pressed={mode === 'register'}
          >
            Register
          </button>
        </div>

        <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <label>
              Full name
              <input
                type="text"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                autoComplete="name"
                required
                minLength={2}
                maxLength={100}
              />
            </label>
          )}

          <label>
            Email address
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              minLength={6}
              required
            />
          </label>

          {error && <p role="alert" className="auth-error">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading
              ? 'Please wait…'
              : mode === 'login'
                ? 'Login'
                : 'Create account'}
          </button>
          <Link to="/forgot-password">Forgot your password?</Link>
        </form>
      </section>
    </main>
  );
}