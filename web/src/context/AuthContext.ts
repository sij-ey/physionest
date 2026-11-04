import { createContext, useContext } from 'react';
import type { User } from 'firebase/auth';

export interface AppUser {
  id: string;
  firebaseUid: string;
  email: string | null;
  displayName: string | null;
  status: string;
  platformRole: 'USER' | 'SUPER_ADMIN';
}

export interface OrganizationMembership {
  membershipId: string;
  role: string;
  status: string;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
}

export interface AuthContextValue {
  firebaseUser: User | null;
  appUser: AppUser | null;
  organizations: OrganizationMembership[];
  loading: boolean;
  error: string | null;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
);

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
}
