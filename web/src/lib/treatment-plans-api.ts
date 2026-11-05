import { auth } from './firebase';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1'
).replace(/\/$/, '');

export type TreatmentPlanStatus =
  | 'DRAFT'
  | 'ACTIVE'
  | 'ON_HOLD'
  | 'COMPLETED'
  | 'DISCONTINUED';

export type TreatmentGoalStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'ACHIEVED'
  | 'NOT_ACHIEVED';

export type TreatmentReviewOutcome =
  | 'IMPROVING'
  | 'NO_CHANGE'
  | 'DECLINING'
  | 'GOALS_MET'
  | 'NEEDS_REVISION';

export interface TreatmentGoal {
  id: string;
  planId: string;
  description: string;
  targetOutcome?: string | null;
  targetDate?: string | null;
  status: TreatmentGoalStatus;
  achievedAt?: string | null;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface TreatmentIntervention {
  id: string;
  planId: string;
  interventionType: string;
  description: string;
  dosage?: string | null;
  frequency?: string | null;
  durationMinutes?: number | null;
  notes?: string | null;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface TreatmentPlanReview {
  id: string;
  planId: string;
  reviewedByUserId: string;
  reviewedAt: string;
  outcome: TreatmentReviewOutcome;
  progressSummary: string;
  recommendations?: string | null;
  nextReviewDate?: string | null;
  createdAt?: string;
  reviewer?: {
    id: string;
    displayName: string;
  };
}

export interface TreatmentPlan {
  id: string;
  organizationId: string;
  patientId: string;
  createdByUserId: string;
  clinicalAssessmentId?: string | null;
  title: string;
  diagnosis?: string | null;
  description?: string | null;
  clinicalNotes?: string | null;
  status: TreatmentPlanStatus;
  startDate?: string | null;
  targetEndDate?: string | null;
  nextReviewDate?: string | null;
  frequencyPerWeek?: number | null;
  createdAt: string;
  updatedAt: string;
  goals: TreatmentGoal[];
  interventions: TreatmentIntervention[];
  reviews: TreatmentPlanReview[];
  creator?: {
    id: string;
    displayName: string;
  };
  clinicalAssessment?: {
    id: string;
    assessmentType: string;
    assessedAt: string;
  } | null;
}

export interface CreateTreatmentGoalInput {
  description: string;
  targetOutcome?: string;
  targetDate?: string;
  sortOrder?: number;
}

export interface CreateTreatmentInterventionInput {
  interventionType: string;
  description: string;
  dosage?: string;
  frequency?: string;
  durationMinutes?: number;
  notes?: string;
  sortOrder?: number;
}

export interface CreateTreatmentPlanInput {
  title: string;
  diagnosis?: string;
  description?: string;
  clinicalNotes?: string;
  clinicalAssessmentId?: string;
  startDate?: string;
  targetEndDate?: string;
  nextReviewDate?: string;
  frequencyPerWeek?: number;
  goals: CreateTreatmentGoalInput[];
  interventions: CreateTreatmentInterventionInput[];
}

export interface UpdateTreatmentPlanInput {
  title?: string;
  diagnosis?: string;
  description?: string;
  clinicalNotes?: string;
  clinicalAssessmentId?: string;
  startDate?: string;
  targetEndDate?: string;
  nextReviewDate?: string;
  frequencyPerWeek?: number;
  goals?: CreateTreatmentGoalInput[];
  interventions?: CreateTreatmentInterventionInput[];
}

export interface UpdateTreatmentGoalInput {
  description?: string;
  targetOutcome?: string;
  targetDate?: string;
  status?: TreatmentGoalStatus;
  sortOrder?: number;
}

export interface CreateTreatmentReviewInput {
  outcome: TreatmentReviewOutcome;
  progressSummary: string;
  recommendations?: string;
  nextReviewDate?: string;
}

async function treatmentPlanRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error('Please sign in before accessing treatment plans.');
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
      data?.message ?? `Request failed (${response.status}).`;

    throw new Error(
      Array.isArray(message) ? message.join(', ') : message,
    );
  }

  return data as T;
}

function treatmentPlansPath(
  organizationId: string,
  patientId: string,
) {
  return (
    `/organizations/${encodeURIComponent(organizationId)}` +
    `/patients/${encodeURIComponent(patientId)}/treatment-plans`
  );
}

export async function getTreatmentPlans(
  organizationId: string,
  patientId: string,
): Promise<TreatmentPlan[]> {
  const response = await treatmentPlanRequest<
    TreatmentPlan[] | { plans: TreatmentPlan[] }
  >(treatmentPlansPath(organizationId, patientId));

  return Array.isArray(response) ? response : response.plans;
}

export function getTreatmentPlan(
  organizationId: string,
  patientId: string,
  planId: string,
): Promise<TreatmentPlan> {
  return treatmentPlanRequest<TreatmentPlan>(
    `${treatmentPlansPath(organizationId, patientId)}/${encodeURIComponent(planId)}`,
  );
}

export function createTreatmentPlan(
  organizationId: string,
  patientId: string,
  input: CreateTreatmentPlanInput,
): Promise<TreatmentPlan> {
  return treatmentPlanRequest<TreatmentPlan>(
    treatmentPlansPath(organizationId, patientId),
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

export function updateTreatmentPlan(
  organizationId: string,
  patientId: string,
  planId: string,
  input: UpdateTreatmentPlanInput,
): Promise<TreatmentPlan> {
  return treatmentPlanRequest<TreatmentPlan>(
    `${treatmentPlansPath(organizationId, patientId)}/${encodeURIComponent(planId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );
}

export function updateTreatmentGoal(
  organizationId: string,
  patientId: string,
  planId: string,
  goalId: string,
  input: UpdateTreatmentGoalInput,
): Promise<TreatmentGoal> {
  return treatmentPlanRequest<TreatmentGoal>(
    `${treatmentPlansPath(organizationId, patientId)}/${encodeURIComponent(planId)}/goals/${encodeURIComponent(goalId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );
}

export function addTreatmentPlanReview(
  organizationId: string,
  patientId: string,
  planId: string,
  input: CreateTreatmentReviewInput,
): Promise<TreatmentPlanReview> {
  return treatmentPlanRequest<TreatmentPlanReview>(
    `${treatmentPlansPath(organizationId, patientId)}/${encodeURIComponent(planId)}/reviews`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

export function updateTreatmentPlanStatus(
  organizationId: string,
  patientId: string,
  planId: string,
  status: TreatmentPlanStatus,
): Promise<TreatmentPlan> {
  return treatmentPlanRequest<TreatmentPlan>(
    `${treatmentPlansPath(organizationId, patientId)}/${encodeURIComponent(planId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
  );
}