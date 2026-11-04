
import {
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '../lib/firebase';

import {
  AuthContext,
  type AppUser,
  type OrganizationMembership,
} from '../context/AuthContext';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

async function fetchProfile(token: string): Promise<AppUser> {
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    throw new Error(
      response.status === 401
        ? 'Your session is no longer valid. Please sign in again.'
        : 'Unable to load your account profile.',
    );
  }

  const data = await response.json();
  return data.user as AppUser;
}

async function fetchOrganizations(
  token: string,
): Promise<OrganizationMembership[]> {
  const response = await fetch(
    `${API_BASE_URL}/auth/me/organizations`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  if (!response.ok) {
    throw new Error(
      'Unable to load your organization memberships.',
    );
  }

  const data = await response.json();
  return data.organizations as OrganizationMembership[];
}

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);

  const [organizations, setOrganizations] = useState<
    OrganizationMembership[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;

      setFirebaseUser(user);
      setAppUser(null);
      setOrganizations([]);
      setError(null);

      if (!user) {
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const token = await user.getIdToken();
        const profile = await fetchProfile(token);

        if (profile.status !== 'ACTIVE') {
          throw new Error('This account is not active.');
        }

        const memberships = await fetchOrganizations(token);

        if (!active) return;

        setAppUser(profile);
        setOrganizations(memberships);
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to verify your account.',
        );
      } finally {
        if (active) setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  async function refreshProfile() {
    const user = auth.currentUser;

    if (!user) {
      setAppUser(null);
      setOrganizations([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const token = await user.getIdToken();
      const profile = await fetchProfile(token);
      const memberships = await fetchOrganizations(token);

      if (profile.status !== 'ACTIVE') {
        throw new Error('This account is not active.');
      }

      setAppUser(profile);
      setOrganizations(memberships);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to refresh your profile.',
      );

      throw err;
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    const { signOut } = await import('firebase/auth');

    await signOut(auth);

    setFirebaseUser(null);
    setAppUser(null);
    setOrganizations([]);
    setError(null);
  }

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        appUser,
        organizations,
        loading,
        error,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
