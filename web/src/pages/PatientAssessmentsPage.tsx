import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import {
  createClinicalAssessment,
  getClinicalAssessments,
  updateClinicalAssessment,
  type AssessmentType,
  type ClinicalAssessment,
  type ClinicalAssessmentInput,
  type MeasurementSide,
  type MovementType,
  type RangeOfMotionInput,
} from '../lib/clinical-assessments-api';
import './PatientAssessmentsPage.css';

interface MeasurementFormRow extends RangeOfMotionInput {
  rowId: string;
}

function createEmptyMeasurement(): MeasurementFormRow {
  return {
    rowId: `${Date.now()}-${Math.random()}`,
    bodyRegion: '',
    movement: '',
    side: 'NOT_APPLICABLE',
    movementType: 'ACTIVE',
    measurementDegrees: 0,
    notes: '',
  };
}

function localDateTimeValue(date = new Date()) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000)
    .toISOString()
    .slice(0, 16);
}

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

export default function PatientAssessmentsPage() {
  const { organizationId, patientId } = useParams<{
    organizationId: string;
    patientId: string;
  }>();

  const { appUser, organizations } = useAuth();

  const membership = useMemo(
    () =>
      organizations.find(
        (item) => item.organization.id === organizationId,
      ),
    [organizations, organizationId],
  );

  const role = membership?.role;
  const canCreate = role === 'PHYSIOTHERAPIST';
  const canView =
    role === 'PHYSIOTHERAPIST' ||
    role === 'OWNER' ||
    role === 'CLINIC_ADMIN';

  const [assessments, setAssessments] = useState<ClinicalAssessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingAssessmentId, setEditingAssessmentId] = useState<string | null>(
    null,
  );

  const [assessmentType, setAssessmentType] =
    useState<AssessmentType>('INITIAL');
  const [assessedAt, setAssessedAt] = useState(localDateTimeValue());
  const [subjectiveNotes, setSubjectiveNotes] = useState('');
  const [objectiveNotes, setObjectiveNotes] = useState('');
  const [painScore, setPainScore] = useState('');
  const [painLocation, setPainLocation] = useState('');
  const [painDescription, setPainDescription] = useState('');
  const [functionalLimitations, setFunctionalLimitations] = useState('');
  const [clinicalImpression, setClinicalImpression] = useState('');
  const [treatmentRecommendations, setTreatmentRecommendations] = useState('');
  const [measurements, setMeasurements] = useState<MeasurementFormRow[]>([]);

  const loadAssessments = useCallback(async () => {
    if (!organizationId || !patientId) return;

    setLoading(true);
    setPageError(null);

    try {
      const result = await getClinicalAssessments(organizationId, patientId);
      setAssessments(result);
    } catch (error) {
      setPageError(
        error instanceof Error
          ? error.message
          : 'Unable to load clinical assessments.',
      );
    } finally {
      setLoading(false);
    }
  }, [organizationId, patientId]);

  useEffect(() => {
    void loadAssessments();
  }, [loadAssessments]);

  function resetForm() {
    setEditingAssessmentId(null);
    setAssessmentType('INITIAL');
    setAssessedAt(localDateTimeValue());
    setSubjectiveNotes('');
    setObjectiveNotes('');
    setPainScore('');
    setPainLocation('');
    setPainDescription('');
    setFunctionalLimitations('');
    setClinicalImpression('');
    setTreatmentRecommendations('');
    setMeasurements([]);
    setFormError(null);
  }

  function closeForm() {
    setShowForm(false);
    resetForm();
  }

  function startEditing(assessment: ClinicalAssessment) {
    setEditingAssessmentId(assessment.id);
    setAssessmentType(assessment.assessmentType);
    setAssessedAt(localDateTimeValue(new Date(assessment.assessedAt)));
    setSubjectiveNotes(assessment.subjectiveNotes || '');
    setObjectiveNotes(assessment.objectiveNotes || '');
    setPainScore(
      assessment.painScore === null || assessment.painScore === undefined
        ? ''
        : String(assessment.painScore),
    );
    setPainLocation(assessment.painLocation || '');
    setPainDescription(assessment.painDescription || '');
    setFunctionalLimitations(assessment.functionalLimitations || '');
    setClinicalImpression(assessment.clinicalImpression || '');
    setTreatmentRecommendations(assessment.treatmentRecommendations || '');
    setMeasurements(
      (assessment.measurements || []).map((item) => ({
        rowId: item.id,
        bodyRegion: item.bodyRegion,
        movement: item.movement,
        side: item.side,
        movementType: item.movementType,
        measurementDegrees: item.measurementDegrees,
        notes: item.notes || '',
      })),
    );
    setFormError(null);
    setShowForm(true);
  }

  function updateMeasurement(
    rowId: string,
    field: keyof RangeOfMotionInput,
    value: string | number,
  ) {
    setMeasurements((current) =>
      current.map((row) =>
        row.rowId === rowId ? { ...row, [field]: value } : row,
      ),
    );
  }

  function removeMeasurement(rowId: string) {
    setMeasurements((current) =>
      current.filter((row) => row.rowId !== rowId),
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!organizationId || !patientId) return;

    if (painScore !== '' && (Number(painScore) < 0 || Number(painScore) > 10)) {
      setFormError('Pain score must be between 0 and 10.');
      return;
    }

    for (const row of measurements) {
      if (
        !row.bodyRegion.trim() ||
        !row.movement.trim() ||
        !Number.isFinite(Number(row.measurementDegrees)) ||
        Number(row.measurementDegrees) < 0
      ) {
        setFormError(
          'Complete the body region, movement and a valid non-negative degree value for every measurement.',
        );
        return;
      }
    }

    const input: ClinicalAssessmentInput = {
      assessmentType,
      assessedAt: new Date(assessedAt).toISOString(),
      subjectiveNotes: subjectiveNotes.trim() || undefined,
      objectiveNotes: objectiveNotes.trim() || undefined,
      painScore: painScore === '' ? undefined : Number(painScore),
      painLocation: painLocation.trim() || undefined,
      painDescription: painDescription.trim() || undefined,
      functionalLimitations: functionalLimitations.trim() || undefined,
      clinicalImpression: clinicalImpression.trim() || undefined,
      treatmentRecommendations: treatmentRecommendations.trim() || undefined,
      measurements: measurements.map(
        ({ rowId: _rowId, ...measurement }) => ({
          ...measurement,
          bodyRegion: measurement.bodyRegion.trim(),
          movement: measurement.movement.trim(),
          measurementDegrees: Number(measurement.measurementDegrees),
          notes: measurement.notes?.trim() || undefined,
        }),
      ),
    };

    setSaving(true);
    setFormError(null);

    try {
      if (editingAssessmentId) {
        await updateClinicalAssessment(
          organizationId,
          patientId,
          editingAssessmentId,
          input,
        );
      } else {
        await createClinicalAssessment(organizationId, patientId, input);
      }

      closeForm();
      await loadAssessments();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Unable to save the assessment.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (!organizationId || !patientId) {
    return <main className="clinical-page"><p>Patient or clinic information is missing.</p></main>;
  }

  if (!membership || !canView) {
    return (
      <main className="clinical-page">
        <h1>Clinical assessments</h1>
        <p>You do not have an active clinic role that permits access to these records.</p>
        <Link to="/dashboard">Return to dashboard</Link>
      </main>
    );
  }

  return (
    <main className="clinical-page">
      <header className="clinical-page-header">
        <div>
          <Link
            to={`/organizations/${organizationId}/patients`}
            className="clinical-back-link"
          >
            ← Back to patients
          </Link>
          <h1>Clinical assessments</h1>
          <p>
            {membership.organization.name} · Patient record
          </p>
        </div>

        {canCreate && !showForm && (
          <button
            type="button"
            className="clinical-primary-button"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
          >
            New assessment
          </button>
        )}
      </header>

      {pageError && <div className="clinical-alert">{pageError}</div>}

      {showForm && canCreate && (
        <section className="clinical-form-card">
          <div className="clinical-section-heading">
            <div>
              <h2>{editingAssessmentId ? 'Edit assessment' : 'New assessment'}</h2>
              <p>Record clinical findings and range-of-motion measurements.</p>
            </div>
            <button
              type="button"
              className="clinical-secondary-button"
              onClick={closeForm}
              disabled={saving}
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="clinical-form-grid">
              <label>
                Assessment type
                <select
                  value={assessmentType}
                  onChange={(event) =>
                    setAssessmentType(event.target.value as AssessmentType)
                  }
                >
                  <option value="INITIAL">Initial assessment</option>
                  <option value="FOLLOW_UP">Follow-up assessment</option>
                </select>
              </label>

              <label>
                Assessment date and time
                <input
                  type="datetime-local"
                  value={assessedAt}
                  onChange={(event) => setAssessedAt(event.target.value)}
                  required
                />
              </label>

              <label>
                Pain score (0–10)
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="1"
                  value={painScore}
                  onChange={(event) => setPainScore(event.target.value)}
                  placeholder="Leave blank if not assessed"
                />
              </label>

              <label>
                Pain location
                <input
                  value={painLocation}
                  onChange={(event) => setPainLocation(event.target.value)}
                  placeholder="e.g. Lower back"
                />
              </label>
            </div>

            <label className="clinical-full-field">
              Pain description
              <textarea
                value={painDescription}
                onChange={(event) => setPainDescription(event.target.value)}
                rows={2}
              />
            </label>

            <label className="clinical-full-field">
              Subjective notes
              <textarea
                value={subjectiveNotes}
                onChange={(event) => setSubjectiveNotes(event.target.value)}
                rows={3}
                placeholder="Patient's reported symptoms and history..."
              />
            </label>

            <label className="clinical-full-field">
              Objective notes
              <textarea
                value={objectiveNotes}
                onChange={(event) => setObjectiveNotes(event.target.value)}
                rows={3}
                placeholder="Observed findings and examination results..."
              />
            </label>

            <label className="clinical-full-field">
              Functional limitations
              <textarea
                value={functionalLimitations}
                onChange={(event) => setFunctionalLimitations(event.target.value)}
                rows={2}
              />
            </label>

            <label className="clinical-full-field">
              Clinical impression
              <textarea
                value={clinicalImpression}
                onChange={(event) => setClinicalImpression(event.target.value)}
                rows={3}
              />
            </label>

            <label className="clinical-full-field">
              Treatment recommendations
              <textarea
                value={treatmentRecommendations}
                onChange={(event) =>
                  setTreatmentRecommendations(event.target.value)
                }
                rows={3}
              />
            </label>

            <section className="clinical-measurements">
              <div className="clinical-section-heading">
                <div>
                  <h3>Range-of-motion measurements</h3>
                  <p>Enter each measured movement in degrees.</p>
                </div>
                <button
                  type="button"
                  className="clinical-secondary-button"
                  onClick={() =>
                    setMeasurements((current) => [
                      ...current,
                      createEmptyMeasurement(),
                    ])
                  }
                >
                  Add measurement
                </button>
              </div>

              {measurements.length === 0 && (
                <p className="clinical-muted">
                  No measurements added. You can add them if required.
                </p>
              )}

              {measurements.map((row, index) => (
                <div className="clinical-measurement-row" key={row.rowId}>
                  <div className="clinical-measurement-title">
                    <strong>Measurement {index + 1}</strong>
                    <button
                      type="button"
                      className="clinical-remove-button"
                      onClick={() => removeMeasurement(row.rowId)}
                    >
                      Remove
                    </button>
                  </div>

                  <div className="clinical-form-grid">
                    <label>
                      Body region
                      <input
                        value={row.bodyRegion}
                        onChange={(event) =>
                          updateMeasurement(row.rowId, 'bodyRegion', event.target.value)
                        }
                        placeholder="e.g. Shoulder"
                        required
                      />
                    </label>

                    <label>
                      Movement
                      <input
                        value={row.movement}
                        onChange={(event) =>
                          updateMeasurement(row.rowId, 'movement', event.target.value)
                        }
                        placeholder="e.g. Flexion"
                        required
                      />
                    </label>

                    <label>
                      Side
                      <select
                        value={row.side}
                        onChange={(event) =>
                          updateMeasurement(
                            row.rowId,
                            'side',
                            event.target.value as MeasurementSide,
                          )
                        }
                      >
                        <option value="NOT_APPLICABLE">Not applicable</option>
                        <option value="LEFT">Left</option>
                        <option value="RIGHT">Right</option>
                      </select>
                    </label>

                    <label>
                      Movement type
                      <select
                        value={row.movementType}
                        onChange={(event) =>
                          updateMeasurement(
                            row.rowId,
                            'movementType',
                            event.target.value as MovementType,
                          )
                        }
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="PASSIVE">Passive</option>
                      </select>
                    </label>

                    <label>
                      Measurement (degrees)
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={row.measurementDegrees}
                        onChange={(event) =>
                          updateMeasurement(
                            row.rowId,
                            'measurementDegrees',
                            Number(event.target.value),
                          )
                        }
                        required
                      />
                    </label>

                    <label>
                      Notes
                      <input
                        value={row.notes || ''}
                        onChange={(event) =>
                          updateMeasurement(row.rowId, 'notes', event.target.value)
                        }
                      />
                    </label>
                  </div>
                </div>
              ))}
            </section>

            {formError && <div className="clinical-alert">{formError}</div>}

            <div className="clinical-form-actions">
              <button
                type="button"
                className="clinical-secondary-button"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="clinical-primary-button"
                disabled={saving}
              >
                {saving
                  ? 'Saving...'
                  : editingAssessmentId
                    ? 'Save changes'
                    : 'Save assessment'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="clinical-history">
        <div className="clinical-section-heading">
          <div>
            <h2>Assessment history</h2>
            <p>{assessments.length} assessment(s) recorded</p>
          </div>
        </div>

        {loading ? (
          <p>Loading assessment history...</p>
        ) : assessments.length === 0 ? (
          <div className="clinical-empty-state">
            <h3>No assessments recorded</h3>
            <p>
              Clinical assessments saved for this patient will appear here.
            </p>
          </div>
        ) : (
          <div className="clinical-assessment-list">
            {assessments.map((assessment) => {
              const canEdit =
                role === 'PHYSIOTHERAPIST' &&
                assessment.therapistUserId === appUser?.id;

              return (
                <article className="clinical-assessment-card" key={assessment.id}>
                  <div className="clinical-assessment-card-header">
                    <div>
                      <span className="clinical-assessment-type">
                        {assessment.assessmentType === 'INITIAL'
                          ? 'Initial assessment'
                          : 'Follow-up assessment'}
                      </span>
                      <h3>{formatDate(assessment.assessedAt)}</h3>
                      <p>
                        Physiotherapist:{' '}
                        {assessment.therapist?.displayName || 'Not specified'}
                      </p>
                    </div>

                    {canEdit && (
                      <button
                        type="button"
                        className="clinical-secondary-button"
                        onClick={() => startEditing(assessment)}
                      >
                        Edit
                      </button>
                    )}
                  </div>

                  {assessment.painScore !== null &&
                    assessment.painScore !== undefined && (
                      <p>
                        <strong>Pain score:</strong> {assessment.painScore}/10
                        {assessment.painLocation
                          ? ` · ${assessment.painLocation}`
                          : ''}
                      </p>
                    )}

                  {assessment.painDescription && (
                    <div className="clinical-record-field">
                      <strong>Pain description</strong>
                      <p>{assessment.painDescription}</p>
                    </div>
                  )}

                  {assessment.subjectiveNotes && (
                    <div className="clinical-record-field">
                      <strong>Subjective notes</strong>
                      <p>{assessment.subjectiveNotes}</p>
                    </div>
                  )}

                  {assessment.objectiveNotes && (
                    <div className="clinical-record-field">
                      <strong>Objective notes</strong>
                      <p>{assessment.objectiveNotes}</p>
                    </div>
                  )}

                  {assessment.functionalLimitations && (
                    <div className="clinical-record-field">
                      <strong>Functional limitations</strong>
                      <p>{assessment.functionalLimitations}</p>
                    </div>
                  )}

                  {assessment.clinicalImpression && (
                    <div className="clinical-record-field">
                      <strong>Clinical impression</strong>
                      <p>{assessment.clinicalImpression}</p>
                    </div>
                  )}

                  {assessment.treatmentRecommendations && (
                    <div className="clinical-record-field">
                      <strong>Treatment recommendations</strong>
                      <p>{assessment.treatmentRecommendations}</p>
                    </div>
                  )}

                  {assessment.measurements?.length > 0 && (
                    <div className="clinical-record-field">
                      <strong>Range-of-motion measurements</strong>
                      <div className="clinical-measurement-table-wrapper">
                        <table className="clinical-measurement-table">
                          <thead>
                            <tr>
                              <th>Region</th>
                              <th>Movement</th>
                              <th>Side</th>
                              <th>Type</th>
                              <th>Degrees</th>
                              <th>Notes</th>
                            </tr>
                          </thead>
                          <tbody>
                            {assessment.measurements.map((measurement) => (
                              <tr key={measurement.id}>
                                <td>{measurement.bodyRegion}</td>
                                <td>{measurement.movement}</td>
                                <td>{measurement.side.replaceAll('_', ' ')}</td>
                                <td>{measurement.movementType}</td>
                                <td>{measurement.measurementDegrees}°</td>
                                <td>{measurement.notes || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}