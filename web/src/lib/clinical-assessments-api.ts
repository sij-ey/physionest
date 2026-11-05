import { auth } from './firebase';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1'
).replace(/\/$/, '');

export type AssessmentType = 'INITIAL' | 'FOLLOW_UP';
export type MeasurementSide = 'LEFT' | 'RIGHT' | 'NOT_APPLICABLE';
export type MovementType = 'ACTIVE' | 'PASSIVE';

export interface RangeOfMotionInput {
  bodyRegion: string;
  movement: string;
  side: MeasurementSide;
  movementType: MovementType;
  measurementDegrees: number;
  notes?: string;
}

export interface ClinicalAssessmentInput {
  assessmentType: AssessmentType;
  assessedAt: string;
  subjectiveNotes?: string;
  objectiveNotes?: string;
  painScore?: number;
  painLocation?: string;
  painDescription?: string;
  functionalLimitations?: string;
  clinicalImpression?: string;
  treatmentRecommendations?: string;
  measurements?: RangeOfMotionInput[];
}

export interface RangeOfMotionMeasurement {
  id: string;
  bodyRegion: string;
  movement: string;
  side: MeasurementSide;
  movementType: MovementType;
  measurementDegrees: number;
  notes?: string | null;
}

export interface ClinicalAssessment {
  id: string;
  organizationId: string;
  patientId: string;
  therapistUserId: string;
  assessmentType: AssessmentType;
  assessedAt: string;
  subjectiveNotes?: string | null;
  objectiveNotes?: string | null;
  painScore?: number | null;
  painLocation?: string | null;
  painDescription?: string | null;
  functionalLimitations?: string | null;
  clinicalImpression?: string | null;
  treatmentRecommendations?: string | null;
  createdAt: string;
  updatedAt: string;
  measurements: RangeOfMotionMeasurement[];
  therapist?: {
    id: string;
    displayName?: string | null;
  };
}

async function assessmentRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error('You must be signed in to access clinical assessments.');
  }

  const token = await user.getIdToken();

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message ||
        data.error ||
        `Clinical assessment request failed (${response.status}).`,
    );
  }

  return data as T;
}

function patientAssessmentsPath(
  organizationId: string,
  patientId: string,
) {
  return `/organizations/${encodeURIComponent(
    organizationId,
  )}/patients/${encodeURIComponent(patientId)}/assessments`;
}

export async function getClinicalAssessments(
  organizationId: string,
  patientId: string,
): Promise<ClinicalAssessment[]> {
  const data = await assessmentRequest<{
    assessments: ClinicalAssessment[];
  }>(patientAssessmentsPath(organizationId, patientId));

  return data.assessments;
}

export async function getClinicalAssessment(
  organizationId: string,
  patientId: string,
  assessmentId: string,
): Promise<ClinicalAssessment> {
  const data = await assessmentRequest<{
    assessment: ClinicalAssessment;
  }>(
    `${patientAssessmentsPath(
      organizationId,
      patientId,
    )}/${encodeURIComponent(assessmentId)}`,
  );

  return data.assessment;
}

export async function createClinicalAssessment(
  organizationId: string,
  patientId: string,
  input: ClinicalAssessmentInput,
): Promise<ClinicalAssessment> {
  const data = await assessmentRequest<{
    assessment: ClinicalAssessment;
  }>(patientAssessmentsPath(organizationId, patientId), {
    method: 'POST',
    body: JSON.stringify(input),
  });

  return data.assessment;
}

export async function updateClinicalAssessment(
  organizationId: string,
  patientId: string,
  assessmentId: string,
  input: Partial<ClinicalAssessmentInput>,
): Promise<ClinicalAssessment> {
  const data = await assessmentRequest<{
    assessment: ClinicalAssessment;
  }>(
    `${patientAssessmentsPath(
      organizationId,
      patientId,
    )}/${encodeURIComponent(assessmentId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );

  return data.assessment;
}