import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import './PasswordResetPage.css';

import {
  assignPatient,
  createPatient,
  getAssignableTherapists,
  getPatients,
  type Patient,
  type Therapist,
} from '../lib/patients-api';

import './MyPatientsPage.css';

export default function MyPatientsPage() {
  const { organizationId } = useParams<{ organizationId: string }>();
  const { organizations } = useAuth();

  const membership = organizations.find(
    (item) => item.organization.id === organizationId,
  );

  const role = membership?.role ?? '';
  const canAssignPatients =
    role === 'OWNER' || role === 'CLINIC_ADMIN';

  const [patients, setPatients] = useState<Patient[]>([]);
  const [therapists, setTherapists] = useState<Therapist[]>([]);
  const [search, setSearch] = useState('');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');

  const [selectedTherapists, setSelectedTherapists] =
    useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [assigningPatientId, setAssigningPatientId] =
    useState<string | null>(null);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadPatients() {
    if (!organizationId) return;

    const result = await getPatients(organizationId);
    setPatients(result);
  }

  async function loadPage() {
    if (!organizationId) {
      setError('No clinic was selected.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError('');

      const patientResults = await getPatients(organizationId);
      setPatients(patientResults);

      if (canAssignPatients) {
        const therapistResults =
          await getAssignableTherapists(organizationId);

        setTherapists(therapistResults);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load patient records.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPage();
  }, [organizationId, canAssignPatients]);

  const filteredPatients = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return patients;

    return patients.filter((patient) =>
      `${patient.firstName} ${patient.lastName}`
        .toLowerCase()
        .includes(term),
    );
  }, [patients, search]);

  async function handleCreatePatient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!organizationId) return;

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      await createPatient(organizationId, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        ...(dateOfBirth ? { dateOfBirth } : {}),
      });

      setFirstName('');
      setLastName('');
      setDateOfBirth('');

      await loadPatients();

      setSuccess('Patient registered successfully.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to register patient.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleAssignPatient(patientId: string) {
    if (!organizationId) return;

    const therapistUserId = selectedTherapists[patientId];

    if (!therapistUserId) {
      setError('Select a physiotherapist before assigning the patient.');
      return;
    }

    try {
      setAssigningPatientId(patientId);
      setError('');
      setSuccess('');

      await assignPatient(
        organizationId,
        patientId,
        therapistUserId,
      );

      setSuccess('Patient assigned successfully.');
      await loadPatients();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to assign this patient.',
      );
    } finally {
      setAssigningPatientId(null);
    }
  }

  function formatDate(value?: string | null) {
    if (!value) return 'Not provided';

    const datePart = value.split('T')[0];
    const date = new Date(`${datePart}T00:00:00`);

    return Number.isNaN(date.getTime())
      ? 'Not provided'
      : date.toLocaleDateString();
  }

  if (!organizationId || !membership) {
    return (
      <main className="patients-page">
        <h1>Patient Care</h1>
        <p role="alert">
          You do not have an active membership in this clinic.
        </p>
        <Link to="/dashboard">Return to dashboard</Link>
      </main>
    );
  }

  return (
    <main className="patients-page">
      <header className="patients-header">
        <div>
          <p className="patients-eyebrow">Physionest / Clinical workspace</p>
          <h1>Patient Care</h1>
          <p>
            Manage patient records for {membership.organization.name}.
          </p>
        </div>

        <Link to="/dashboard" className="patients-back-link">
          Back to dashboard
        </Link>
      </header>

      {error && (
        <div className="patients-message patients-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="patients-message patients-success" role="status">
          {success}
        </div>
      )}

      <section className="patient-form-section">
        <div className="patients-section-heading">
          <div>
            <h2>Register a patient</h2>
            <p>
              Add a patient to this clinic's records.
              {role === 'PHYSIOTHERAPIST' &&
                ' The patient will automatically be assigned to you.'}
            </p>
          </div>
        </div>

        <form className="patient-form" onSubmit={handleCreatePatient}>
          <label>
            First name
            <input
              type="text"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              maxLength={100}
              required
            />
          </label>

          <label>
            Last name
            <input
              type="text"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              maxLength={100}
              required
            />
          </label>

          <label>
            Date of birth
            <input
              type="date"
              value={dateOfBirth}
              onChange={(event) => setDateOfBirth(event.target.value)}
            />
          </label>

          <button type="submit" disabled={saving}>
            {saving ? 'Registering...' : 'Register patient'}
          </button>
        </form>
      </section>

      <section className="patient-list-section">
        <div className="patients-section-heading">
          <div>
            <h2>Patient directory</h2>
            <p>
              {patients.length} patient{patients.length === 1 ? '' : 's'} found
            </p>
          </div>

          <input
            className="patient-search"
            type="search"
            placeholder="Search patients..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search patients"
          />
        </div>

        {loading ? (
          <p>Loading patient records...</p>
        ) : filteredPatients.length === 0 ? (
          <div className="patients-empty">
            <h3>No patients found</h3>
            <p>
              {search
                ? 'Try another search term.'
                : 'Register a patient to get started.'}
            </p>
          </div>
        ) : (
          <div className="patients-table-wrapper">
            <table className="patients-table">
              <thead>
                <tr>
                    <th>Patient</th>
                    <th>Date of birth</th>
                    <th>Registered</th>
                    <th>Clinical record</th>
                    {canAssignPatients && <th>Assign physiotherapist</th>}
                </tr>
              </thead>

              <tbody>
                {filteredPatients.map((patient) => (
                  <tr key={patient.id}>
                    <td>
                      <strong>
                        {patient.firstName} {patient.lastName}
                      </strong>
                    </td>

                    <td>{formatDate(patient.dateOfBirth)}</td>
                    <td>{formatDate(patient.createdAt)}</td>

                    <td>
                      <div className="patient-clinical-actions">
                        <Link
                          to={`/organizations/${organizationId}/patients/${patient.id}/assessments`}
                          className="patient-clinical-link"
                        >
                          Assessments
                        </Link>

                        <Link
                          to={`/organizations/${organizationId}/patients/${patient.id}/treatment-plans`}
                          className="patient-clinical-link"
                        >
                          Treatment plans
                        </Link>
                      </div>
                    </td>
                    {canAssignPatients && (
                      <td>
                        <div className="patient-assignment-control">
                          <select
                            value={selectedTherapists[patient.id] ?? ''}
                            onChange={(event) =>
                              setSelectedTherapists((current) => ({
                                ...current,
                                [patient.id]: event.target.value,
                              }))
                            }
                            aria-label={`Select physiotherapist for ${patient.firstName} ${patient.lastName}`}
                          >
                            <option value="">
                              Select physiotherapist
                            </option>

                            {therapists.map((therapist) => (
                              <option
                                key={therapist.id}
                                value={therapist.id}
                              >
                                {therapist.displayName}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={
                              assigningPatientId === patient.id ||
                              !selectedTherapists[patient.id]
                            }
                            onClick={() =>
                              void handleAssignPatient(patient.id)
                            }
                          >
                            {assigningPatientId === patient.id
                              ? 'Assigning...'
                              : 'Assign'}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
