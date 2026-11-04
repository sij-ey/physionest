
import { auth } from './firebase';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1'
).replace(/\/$/, '');

export type InvitableRole =
  | 'CLINIC_ADMIN'
  | 'PHYSIOTHERAPIST'
  | 'ASSISTANT';

export interface CreatedInvitation {
  message: string;
  invitation: {
    id: string;
    email: string;
    role: InvitableRole;
    expiresAt: string;
    organization: {
      id: string;
      name: string;
      slug: string;
    };
  };
  invitationToken?: string;
}

async function authenticatedRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error('Please sign in before continuing.');
  }

  const token = await user.getIdToken();

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data?.message ??
      `Request failed with status ${response.status}.`;

    throw new Error(
      Array.isArray(message) ? message.join(', ') : message,
    );
  }

  return data as T;
}

export function createStaffInvitation(
  organizationId: string,
  email: string,
  role: InvitableRole,
) {
  return authenticatedRequest<CreatedInvitation>(
    `/organizations/${encodeURIComponent(organizationId)}/invitations`,
    {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    },
  );
}

export function acceptStaffInvitation(token: string) {
  return authenticatedRequest<{
    message: string;
    membership: {
      id: string;
      role: string;
      status: string;
      organization: {
        id: string;
        name: string;
        slug: string;
      };
    };
  }>('/invitations/accept', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}
