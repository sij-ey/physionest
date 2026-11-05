
import { auth } from './firebase';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1'
).replace(/\/$/, '');

export interface Patient {
  id: string;
  organizationId: string;
  firstName: string;
  lastName: string;
  dateOfBirth?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Therapist {
  id: string;
  displayName: string;
  email?: string | null;
}

export interface CreatePatientInput {
  firstName: string;
  lastName: string;
  dateOfBirth?: string;
}

async function patientRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error('Please sign in before accessing patient records.');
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

function patientsPath(organizationId: string) {
  return `/organizations/${encodeURIComponent(organizationId)}/patients`;
}

export async function getPatients(
  organizationId: string,
): Promise<Patient[]> {
  const response = await patientRequest<
    Patient[] | { patients: Patient[] }
  >(patientsPath(organizationId));

  return Array.isArray(response) ? response : response.patients;
}

export async function createPatient(
  organizationId: string,
  input: CreatePatientInput,
): Promise<Patient> {
  const response = await patientRequest<{ patient: Patient }>(
    patientsPath(organizationId),
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );

  return response.patient;
}

export async function getAssignableTherapists(
  organizationId: string,
): Promise<Therapist[]> {
  const response = await patientRequest<{
    therapists: Therapist[];
  }>(`${patientsPath(organizationId)}/therapists`);

  return response.therapists;
}

export async function assignPatient(
  organizationId: string,
  patientId: string,
  therapistUserId: string,
) {
  return patientRequest(
    `${patientsPath(organizationId)}/${encodeURIComponent(patientId)}/assignments`,
    {
      method: 'POST',
      body: JSON.stringify({ therapistUserId }),
    },
  );
}
