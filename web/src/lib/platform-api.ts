
import { auth } from './firebase';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000/api/v1'
).replace(/\/$/, '');

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: Pagination;
}

export interface PlatformOverview {
  users: {
    total: number;
    active: number;
    suspended: number;
  };
  organizations: {
    total: number;
  };
  memberships: {
    total: number;
    active: number;
  };
}

export interface PlatformOrganization {
  id: string;
  name: string;
  slug: string;
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
  updatedAt: string;
  membershipCount?: number;
}

export interface PlatformUser {
  id: string;
  email: string | null;
  displayName: string | null;
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
  platformRole: 'USER' | 'SUPER_ADMIN';
  createdAt: string;
  updatedAt: string;
  membershipCount?: number;
}

export interface CreateOrganizationInput {
  name: string;
  slug: string;
}

export interface AssignMembershipInput {
  email: string;
  role: PlatformMembershipRole;
}

export interface CreatePlatformUserInput {
  email: string;
  displayName: string;
  password: string;
  organizationId: string;
  role: PlatformMembershipRole;
}

export type PlatformMembershipRole =
  | 'OWNER'
  | 'CLINIC_ADMIN'
  | 'PHYSIOTHERAPIST'
  | 'ASSISTANT'
  | 'PATIENT';

export type PlatformMembershipStatus =
  | 'ACTIVE'
  | 'INVITED'
  | 'SUSPENDED';

async function platformRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error('You must sign in to continue.');
  }

  const token = await currentUser.getIdToken();

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;

    try {
      const error = await response.json();

      message = Array.isArray(error.message)
        ? error.message.join(', ')
        : error.message || message;
    } catch {
      // Retain the HTTP status message.
    }

    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const platformApi = {
  // Platform overview
  getOverview() {
    return platformRequest<PlatformOverview>(
      '/platform/overview',
    );
  },

  // Organizations
  getOrganizations(page = 1, limit = 20, search = '') {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });

    if (search.trim()) {
      params.set('search', search.trim());
    }

    return platformRequest<
      PaginatedResponse<PlatformOrganization>
    >(`/platform/organizations?${params}`);
  },

  createOrganization(data: CreateOrganizationInput) {
    return platformRequest<PlatformOrganization>(
      '/platform/organizations',
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
    );
  },

    assignMembership(
      organizationId: string,
      data: AssignMembershipInput,
    ) {
      return platformRequest(
        `/platform/organizations/${encodeURIComponent(organizationId)}/memberships`,
        {
          method: 'POST',
          body: JSON.stringify(data),
        },
      );
    },

    updateMembershipRole(
      id: string,
      role: PlatformMembershipRole,
    ) {
      return platformRequest(
        `/platform/memberships/${encodeURIComponent(id)}/role`,
        {
          method: 'PATCH',
          body: JSON.stringify({ role }),
        },
      );
    },

    updateMembershipStatus(
      id: string,
      status: 'ACTIVE' | 'SUSPENDED',
    ) {
      return platformRequest(
        `/platform/memberships/${encodeURIComponent(id)}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
      );
    },

    updateOrganizationStatus(
      id: string,
      status: 'ACTIVE' | 'SUSPENDED',
    ) {
      return platformRequest<PlatformOrganization>(
        `/platform/organizations/${encodeURIComponent(id)}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
      );
    },

      // Create a Firebase account and assign it to a clinic.
    createPlatformUser(data: CreatePlatformUserInput) {
      return platformRequest<{
        user: PlatformUser;
        membership: {
          id: string;
          userId: string;
          organizationId: string;
          role: PlatformMembershipRole;
          status: PlatformMembershipStatus;
        };
      }>('/platform/users', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

  // Users
  getUsers(page = 1, limit = 20, search = '') {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });

    if (search.trim()) {
      params.set('search', search.trim());
    }

    return platformRequest<PaginatedResponse<PlatformUser>>(
      `/platform/users?${params}`,
    );
  },

  updateUserStatus(
    id: string,
    status: PlatformUser['status'],
  ) {
    return platformRequest<PlatformUser>(
      `/platform/users/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    );
  },

  updatePlatformRole(
    id: string,
    platformRole: PlatformUser['platformRole'],
  ) {
    return platformRequest<PlatformUser>(
      `/platform/users/${encodeURIComponent(id)}/platform-role`,
      {
        method: 'PATCH',
        body: JSON.stringify({ platformRole }),
      },
    );
  },
};
