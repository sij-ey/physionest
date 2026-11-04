
import { auth } from './firebase';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1'
).replace(/\/$/, '');

export interface ProgramItem {
  id: string;
  exerciseId?: string | null;
  exerciseTitle: string;
  exerciseInstructions: string;
  sets?: number | null;
  repetitions?: number | null;
  holdSeconds?: number | null;
  frequency?: string | null;
  notes?: string | null;
  sortOrder: number;
}

export interface ProgramVersion {
  id: string;
  version: number;
  publishedAt?: string | null;
  createdAt?: string;
  items?: ProgramItem[];
  _count?: {
    items: number;
  };
}

export interface ExerciseProgram {
  id: string;
  organizationId: string;
  title: string;
  description?: string | null;
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt?: string;
  updatedAt?: string;
  createdBy?: {
    id: string;
    displayName: string;
  };
  versions: ProgramVersion[];
}

async function programRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error('Please sign in before accessing exercise programs.');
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
    const message = data?.message ?? `Request failed (${response.status}).`;
    throw new Error(
      Array.isArray(message) ? message.join(', ') : message,
    );
  }

  return data as T;
}

function organizationPath(organizationId: string) {
  return `/organizations/${encodeURIComponent(organizationId)}/programs`;
}

export async function getPrograms(
  organizationId: string,
): Promise<ExerciseProgram[]> {
  const response = await programRequest<
    ExerciseProgram[] | { programs: ExerciseProgram[] }
  >(organizationPath(organizationId));

  return Array.isArray(response) ? response : response.programs;
}

export function getProgram(
  organizationId: string,
  programId: string,
) {
  return programRequest<ExerciseProgram>(
    `${organizationPath(organizationId)}/${encodeURIComponent(programId)}`,
  );
}
