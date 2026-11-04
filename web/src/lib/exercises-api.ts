
import { auth } from './firebase';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1'
).replace(/\/$/, '');

export type ExerciseDifficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

export interface Exercise {
  id: string;
  organizationId: string;
  title: string;
  description?: string | null;
  instructions: string;
  bodyRegion?: string | null;
  difficulty: ExerciseDifficulty;
  equipment?: string | null;
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateExerciseInput {
  title: string;
  description?: string;
  instructions: string;
  bodyRegion?: string;
  difficulty: ExerciseDifficulty;
  equipment?: string;
}

export type UpdateExerciseInput = Partial<CreateExerciseInput>;

async function exerciseRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error('Please sign in before accessing the exercise library.');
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
    throw new Error(Array.isArray(message) ? message.join(', ') : message);
  }

  return data as T;
}

function organizationPath(organizationId: string) {
  return `/organizations/${encodeURIComponent(organizationId)}/exercises`;
}

export async function getExercises(organizationId: string) {
  const response = await exerciseRequest<
    Exercise[] | { exercises: Exercise[] }
  >(organizationPath(organizationId));

  return Array.isArray(response) ? response : response.exercises;
}

export function createExercise(
  organizationId: string,
  input: CreateExerciseInput,
) {
  return exerciseRequest<Exercise>(organizationPath(organizationId), {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateExercise(
  organizationId: string,
  exerciseId: string,
  input: UpdateExerciseInput,
) {
  return exerciseRequest<Exercise>(
    `${organizationPath(organizationId)}/${encodeURIComponent(exerciseId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );
}

export function archiveExercise(
  organizationId: string,
  exerciseId: string,
) {
  return exerciseRequest<Exercise>(
    `${organizationPath(organizationId)}/${encodeURIComponent(exerciseId)}/archive`,
    { method: 'PATCH' },
  );
}
