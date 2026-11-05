import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';

import {
  addTreatmentPlanReview,
  createTreatmentPlan,
  getTreatmentPlans,
  updateTreatmentGoal,
  updateTreatmentPlanStatus,
  type CreateTreatmentGoalInput,
  type CreateTreatmentInterventionInput,
  type TreatmentGoalStatus,
  type TreatmentPlan,
  type TreatmentPlanStatus,
  type TreatmentReviewOutcome,
} from '../lib/treatment-plans-api';

import './TreatmentPlansPage.css';

const goalStatuses: TreatmentGoalStatus[] = [
  'NOT_STARTED',
  'IN_PROGRESS',
  'ACHIEVED',
  'NOT_ACHIEVED',
];

// const planStatuses: TreatmentPlanStatus[] = [
//   'DRAFT',
//   'ACTIVE',
//   'ON_HOLD',
//   'COMPLETED',
//   'DISCONTINUED',
// ];

const reviewOutcomes: TreatmentReviewOutcome[] = [
  'IMPROVING',
  'NO_CHANGE',
  'DECLINING',
  'GOALS_MET',
  'NEEDS_REVISION',
];

function formatDate(value?: string | null) {
  if (!value) return 'Not set';

  const datePart = value.split('T')[0];
  const date = new Date(`${datePart}T00:00:00`);

  return Number.isNaN(date.getTime())
    ? 'Not set'
    : date.toLocaleDateString();
}

function statusLabel(value: string) {
  return value.replaceAll('_', ' ').toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function allowedTransitions(status: TreatmentPlanStatus): TreatmentPlanStatus[] {
  switch (status) {
    case 'DRAFT':
      return ['ACTIVE'];
    case 'ACTIVE':
      return ['ON_HOLD', 'COMPLETED', 'DISCONTINUED'];
    case 'ON_HOLD':
      return ['ACTIVE', 'COMPLETED', 'DISCONTINUED'];
    default:
      return [];
  }
}

export default function TreatmentPlansPage() {
  const { organizationId, patientId } = useParams<{
    organizationId: string;
    patientId: string;
  }>();

  const { organizations } = useAuth();

  const membership = organizations.find(
    (item) => item.organization.id === organizationId,
  );

  const role = membership?.role ?? '';
  const canManage = role === 'PHYSIOTHERAPIST';

  const [plans, setPlans] = useState<TreatmentPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.id === selectedPlanId) ?? null,
    [plans, selectedPlanId],
  );

  // New treatment plan fields
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [description, setDescription] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [startDate, setStartDate] = useState('');
  const [targetEndDate, setTargetEndDate] = useState('');
  const [nextReviewDate, setNextReviewDate] = useState('');
  const [frequencyPerWeek, setFrequencyPerWeek] = useState('3');

  const [goals, setGoals] = useState<CreateTreatmentGoalInput[]>([
    { description: '', targetOutcome: '', targetDate: '', sortOrder: 1 },
  ]);

  const [interventions, setInterventions] =
    useState<CreateTreatmentInterventionInput[]>([
      {
        interventionType: '',
        description: '',
        dosage: '',
        frequency: '',
        durationMinutes: undefined,
        notes: '',
        sortOrder: 1,
      },
    ]);

  // Review fields
  const [reviewOutcome, setReviewOutcome] =
    useState<TreatmentReviewOutcome>('IMPROVING');
  const [progressSummary, setProgressSummary] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [reviewNextDate, setReviewNextDate] = useState('');

  const loadPlans = useCallback(async () => {
    if (!organizationId || !patientId) return;

    try {
      setLoading(true);
      setError('');

      const result = await getTreatmentPlans(organizationId, patientId);
      setPlans(result);

      setSelectedPlanId((current) => {
        if (current && result.some((plan) => plan.id === current)) {
          return current;
        }

        return result[0]?.id ?? '';
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load treatment plans.',
      );
    } finally {
      setLoading(false);
    }
  }, [organizationId, patientId]);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  function updateGoalField(
    index: number,
    field: keyof CreateTreatmentGoalInput,
    value: string,
  ) {
    setGoals((current) =>
      current.map((goal, i) =>
        i === index ? { ...goal, [field]: value } : goal,
      ),
    );
  }

  function updateInterventionField(
    index: number,
    field: keyof CreateTreatmentInterventionInput,
    value: string,
  ) {
    setInterventions((current) =>
      current.map((intervention, i) =>
        i === index
          ? {
              ...intervention,
              [field]:
                field === 'durationMinutes' || field === 'sortOrder'
                  ? value === '' ? undefined : Number(value)
                  : value,
            }
          : intervention,
      ),
    );
  }

  function addGoal() {
    setGoals((current) => [
      ...current,
      {
        description: '',
        targetOutcome: '',
        targetDate: '',
        sortOrder: current.length + 1,
      },
    ]);
  }

  function removeGoal(index: number) {
    setGoals((current) =>
      current
        .filter((_, i) => i !== index)
        .map((goal, i) => ({ ...goal, sortOrder: i + 1 })),
    );
  }

  function addIntervention() {
    setInterventions((current) => [
      ...current,
      {
        interventionType: '',
        description: '',
        dosage: '',
        frequency: '',
        durationMinutes: undefined,
        notes: '',
        sortOrder: current.length + 1,
      },
    ]);
  }

  function removeIntervention(index: number) {
    setInterventions((current) =>
      current
        .filter((_, i) => i !== index)
        .map((item, i) => ({ ...item, sortOrder: i + 1 })),
    );
  }

  async function handleCreatePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!organizationId || !patientId) return;

    const cleanGoals = goals
      .filter((goal) => goal.description.trim())
      .map((goal, index) => ({
        ...goal,
        description: goal.description.trim(),
        targetOutcome: goal.targetOutcome?.trim() || undefined,
        targetDate: goal.targetDate || undefined,
        sortOrder: index + 1,
      }));

    const cleanInterventions = interventions
      .filter(
        (item) =>
          item.interventionType.trim() && item.description.trim(),
      )
      .map((item, index) => ({
        ...item,
        interventionType: item.interventionType.trim(),
        description: item.description.trim(),
        dosage: item.dosage?.trim() || undefined,
        frequency: item.frequency?.trim() || undefined,
        notes: item.notes?.trim() || undefined,
        sortOrder: index + 1,
      }));

    if (cleanGoals.length === 0) {
      setError('Add at least one treatment goal.');
      return;
    }

    if (cleanInterventions.length === 0) {
      setError('Add at least one treatment intervention.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const created = await createTreatmentPlan(
        organizationId,
        patientId,
        {
          title: title.trim(),
          diagnosis: diagnosis.trim() || undefined,
          description: description.trim() || undefined,
          clinicalNotes: clinicalNotes.trim() || undefined,
          startDate: startDate || undefined,
          targetEndDate: targetEndDate || undefined,
          nextReviewDate: nextReviewDate || undefined,
          frequencyPerWeek: frequencyPerWeek
            ? Number(frequencyPerWeek)
            : undefined,
          goals: cleanGoals,
          interventions: cleanInterventions,
        },
      );

      setShowCreateForm(false);
      setTitle('');
      setDiagnosis('');
      setDescription('');
      setClinicalNotes('');
      setStartDate('');
      setTargetEndDate('');
      setNextReviewDate('');
      setFrequencyPerWeek('3');
      setGoals([
        { description: '', targetOutcome: '', targetDate: '', sortOrder: 1 },
      ]);
      setInterventions([
        {
          interventionType: '',
          description: '',
          dosage: '',
          frequency: '',
          durationMinutes: undefined,
          notes: '',
          sortOrder: 1,
        },
      ]);

      await loadPlans();
      setSelectedPlanId(created.id);
      setSuccess('Treatment plan created successfully.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create treatment plan.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleGoalStatus(
    plan: TreatmentPlan,
    goalId: string,
    status: TreatmentGoalStatus,
  ) {
    if (!organizationId || !patientId) return;

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      await updateTreatmentGoal(
        organizationId,
        patientId,
        plan.id,
        goalId,
        { status },
      );

      await loadPlans();
      setSuccess('Goal progress updated.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update goal.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(
    plan: TreatmentPlan,
    status: TreatmentPlanStatus,
  ) {
    if (!organizationId || !patientId) return;

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      await updateTreatmentPlanStatus(
        organizationId,
        patientId,
        plan.id,
        status,
      );

      await loadPlans();
      setSuccess(`Treatment plan status changed to ${statusLabel(status)}.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to change treatment plan status.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleAddReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!organizationId || !patientId || !selectedPlan) return;

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      await addTreatmentPlanReview(
        organizationId,
        patientId,
        selectedPlan.id,
        {
          outcome: reviewOutcome,
          progressSummary: progressSummary.trim(),
          recommendations: recommendations.trim() || undefined,
          nextReviewDate: reviewNextDate || undefined,
        },
      );

      setProgressSummary('');
      setRecommendations('');
      setReviewNextDate('');

      await loadPlans();
      setSuccess('Treatment review recorded successfully.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to record treatment review.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (!organizationId || !patientId || !membership) {
    return (
      <main className="treatment-plans-page">
        <h1>Treatment plans</h1>
        <p role="alert">
          You do not have an active membership in this clinic.
        </p>
        <Link to="/dashboard">Return to dashboard</Link>
      </main>
    );
  }

  return (
    <main className="treatment-plans-page">
      <header className="treatment-plans-header">
        <div>
          <p className="treatment-eyebrow">Physionest / Clinical workspace</p>
          <h1>Treatment plans</h1>
          <p>
            Manage rehabilitation plans, goals and clinical reviews.
          </p>
        </div>

        <div className="treatment-header-actions">
          <Link
            to={`/organizations/${organizationId}/patients`}
            className="treatment-secondary-link"
          >
            Patient directory
          </Link>

          <Link
            to={`/organizations/${organizationId}/patients/${patientId}/assessments`}
            className="treatment-secondary-link"
          >
            Clinical assessments
          </Link>
        </div>
      </header>

      {error && (
        <div className="treatment-message treatment-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="treatment-message treatment-success" role="status">
          {success}
        </div>
      )}

      <section className="treatment-overview">
        <div>
          <span>Total plans</span>
          <strong>{plans.length}</strong>
        </div>
        <div>
          <span>Active plans</span>
          <strong>
            {plans.filter((plan) => plan.status === 'ACTIVE').length}
          </strong>
        </div>
        <div>
          <span>Draft plans</span>
          <strong>
            {plans.filter((plan) => plan.status === 'DRAFT').length}
          </strong>
        </div>
        <div>
          <span>Completed plans</span>
          <strong>
            {plans.filter((plan) => plan.status === 'COMPLETED').length}
          </strong>
        </div>
      </section>

      <section className="treatment-main-layout">
        <aside className="treatment-plan-sidebar">
          <div className="treatment-section-heading">
            <div>
              <h2>Patient plans</h2>
              <p>{plans.length} recorded</p>
            </div>

            {canManage && (
              <button
                type="button"
                onClick={() => setShowCreateForm((current) => !current)}
              >
                {showCreateForm ? 'Close' : 'New plan'}
              </button>
            )}
          </div>

          {loading ? (
            <p>Loading treatment plans...</p>
          ) : plans.length === 0 ? (
            <p className="treatment-empty">
              No treatment plans have been recorded for this patient.
            </p>
          ) : (
            <div className="treatment-plan-list">
              {plans.map((plan) => (
                <button
                  type="button"
                  key={plan.id}
                  className={`treatment-plan-list-item ${
                    selectedPlanId === plan.id ? 'selected' : ''
                  }`}
                  onClick={() => setSelectedPlanId(plan.id)}
                >
                  <strong>{plan.title}</strong>
                  <span>{statusLabel(plan.status)}</span>
                  <small>
                    Started: {formatDate(plan.startDate)}
                  </small>
                </button>
              ))}
            </div>
          )}
        </aside>

        <div className="treatment-plan-content">
          {showCreateForm && canManage && (
            <section className="treatment-card">
              <div className="treatment-section-heading">
                <div>
                  <h2>Create treatment plan</h2>
                  <p>
                    Define the patient's rehabilitation strategy.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreatePlan}>
                <div className="treatment-form-grid">
                  <label>
                    Plan title *
                    <input
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      required
                      maxLength={200}
                    />
                  </label>

                  <label>
                    Diagnosis
                    <input
                      value={diagnosis}
                      onChange={(event) => setDiagnosis(event.target.value)}
                    />
                  </label>

                  <label>
                    Start date
                    <input
                      type="date"
                      value={startDate}
                      onChange={(event) => setStartDate(event.target.value)}
                    />
                  </label>

                  <label>
                    Target end date
                    <input
                      type="date"
                      value={targetEndDate}
                      onChange={(event) =>
                        setTargetEndDate(event.target.value)
                      }
                    />
                  </label>

                  <label>
                    Next review date
                    <input
                      type="date"
                      value={nextReviewDate}
                      onChange={(event) =>
                        setNextReviewDate(event.target.value)
                      }
                    />
                  </label>

                  <label>
                    Sessions per week
                    <input
                      type="number"
                      min="1"
                      max="14"
                      value={frequencyPerWeek}
                      onChange={(event) =>
                        setFrequencyPerWeek(event.target.value)
                      }
                    />
                  </label>
                </div>

                <label className="treatment-full-field">
                  Plan description
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                  />
                </label>

                <label className="treatment-full-field">
                  Clinical notes
                  <textarea
                    rows={3}
                    value={clinicalNotes}
                    onChange={(event) => setClinicalNotes(event.target.value)}
                  />
                </label>

                <div className="treatment-form-subsection">
                  <div className="treatment-section-heading">
                    <div>
                      <h3>Treatment goals</h3>
                      <p>Define measurable patient outcomes.</p>
                    </div>
                    <button type="button" onClick={addGoal}>
                      Add goal
                    </button>
                  </div>

                  {goals.map((goal, index) => (
                    <div className="treatment-repeat-card" key={index}>
                      <div className="treatment-repeat-heading">
                        <strong>Goal {index + 1}</strong>
                        {goals.length > 1 && (
                          <button
                            type="button"
                            className="treatment-remove-button"
                            onClick={() => removeGoal(index)}
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <label>
                        Goal description *
                        <input
                          value={goal.description}
                          onChange={(event) =>
                            updateGoalField(
                              index,
                              'description',
                              event.target.value,
                            )
                          }
                          required
                        />
                      </label>

                      <div className="treatment-form-grid">
                        <label>
                          Target outcome
                          <input
                            value={goal.targetOutcome ?? ''}
                            onChange={(event) =>
                              updateGoalField(
                                index,
                                'targetOutcome',
                                event.target.value,
                              )
                            }
                          />
                        </label>

                        <label>
                          Target date
                          <input
                            type="date"
                            value={goal.targetDate ?? ''}
                            onChange={(event) =>
                              updateGoalField(
                                index,
                                'targetDate',
                                event.target.value,
                              )
                            }
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="treatment-form-subsection">
                  <div className="treatment-section-heading">
                    <div>
                      <h3>Interventions</h3>
                      <p>Specify the planned treatment activities.</p>
                    </div>
                    <button type="button" onClick={addIntervention}>
                      Add intervention
                    </button>
                  </div>

                  {interventions.map((item, index) => (
                    <div className="treatment-repeat-card" key={index}>
                      <div className="treatment-repeat-heading">
                        <strong>Intervention {index + 1}</strong>
                        {interventions.length > 1 && (
                          <button
                            type="button"
                            className="treatment-remove-button"
                            onClick={() => removeIntervention(index)}
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="treatment-form-grid">
                        <label>
                          Intervention type *
                          <input
                            value={item.interventionType}
                            onChange={(event) =>
                              updateInterventionField(
                                index,
                                'interventionType',
                                event.target.value,
                              )
                            }
                            required
                          />
                        </label>

                        <label>
                          Duration (minutes)
                          <input
                            type="number"
                            min="1"
                            value={item.durationMinutes ?? ''}
                            onChange={(event) =>
                              updateInterventionField(
                                index,
                                'durationMinutes',
                                event.target.value,
                              )
                            }
                          />
                        </label>
                      </div>

                      <label>
                        Description *
                        <textarea
                          rows={2}
                          value={item.description}
                          onChange={(event) =>
                            updateInterventionField(
                              index,
                              'description',
                              event.target.value,
                            )
                          }
                          required
                        />
                      </label>

                      <div className="treatment-form-grid">
                        <label>
                          Dosage
                          <input
                            value={item.dosage ?? ''}
                            onChange={(event) =>
                              updateInterventionField(
                                index,
                                'dosage',
                                event.target.value,
                              )
                            }
                            placeholder="e.g. 2 sets of 10 repetitions"
                          />
                        </label>

                        <label>
                          Frequency
                          <input
                            value={item.frequency ?? ''}
                            onChange={(event) =>
                              updateInterventionField(
                                index,
                                'frequency',
                                event.target.value,
                              )
                            }
                            placeholder="e.g. 3 times per week"
                          />
                        </label>
                      </div>

                      <label>
                        Notes
                        <textarea
                          rows={2}
                          value={item.notes ?? ''}
                          onChange={(event) =>
                            updateInterventionField(
                              index,
                              'notes',
                              event.target.value,
                            )
                          }
                        />
                      </label>
                    </div>
                  ))}
                </div>

                <div className="treatment-form-actions">
                  <button type="submit" disabled={saving}>
                    {saving ? 'Saving...' : 'Create draft plan'}
                  </button>
                  <button
                    type="button"
                    className="treatment-cancel-button"
                    onClick={() => setShowCreateForm(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          )}

          {!showCreateForm && selectedPlan && (
            <>
              <section className="treatment-card">
                <div className="treatment-detail-heading">
                  <div>
                    <p className="treatment-eyebrow">Treatment plan</p>
                    <h2>{selectedPlan.title}</h2>
                    <span
                      className={`treatment-status treatment-status-${selectedPlan.status.toLowerCase()}`}
                    >
                      {statusLabel(selectedPlan.status)}
                    </span>
                  </div>

                  {canManage &&
                    allowedTransitions(selectedPlan.status).length > 0 && (
                      <label className="treatment-status-control">
                        Change status
                        <select
                          value=""
                          disabled={saving}
                          onChange={(event) => {
                            if (event.target.value) {
                              void handleStatusChange(
                                selectedPlan,
                                event.target.value as TreatmentPlanStatus,
                              );
                            }
                          }}
                        >
                          <option value="">Select status</option>
                          {allowedTransitions(selectedPlan.status).map(
                            (status) => (
                              <option key={status} value={status}>
                                {statusLabel(status)}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                    )}
                </div>

                <div className="treatment-detail-grid">
                  <div>
                    <span>Diagnosis</span>
                    <strong>{selectedPlan.diagnosis || 'Not recorded'}</strong>
                  </div>
                  <div>
                    <span>Start date</span>
                    <strong>{formatDate(selectedPlan.startDate)}</strong>
                  </div>
                  <div>
                    <span>Target end date</span>
                    <strong>{formatDate(selectedPlan.targetEndDate)}</strong>
                  </div>
                  <div>
                    <span>Next review</span>
                    <strong>{formatDate(selectedPlan.nextReviewDate)}</strong>
                  </div>
                  <div>
                    <span>Sessions per week</span>
                    <strong>{selectedPlan.frequencyPerWeek ?? 'Not set'}</strong>
                  </div>
                  <div>
                    <span>Created</span>
                    <strong>{formatDate(selectedPlan.createdAt)}</strong>
                  </div>
                </div>

                {selectedPlan.description && (
                  <div className="treatment-prose">
                    <h3>Description</h3>
                    <p>{selectedPlan.description}</p>
                  </div>
                )}

                {selectedPlan.clinicalNotes && (
                  <div className="treatment-prose">
                    <h3>Clinical notes</h3>
                    <p>{selectedPlan.clinicalNotes}</p>
                  </div>
                )}

                {selectedPlan.clinicalAssessment && (
                  <p className="treatment-linked-assessment">
                    Linked assessment:{' '}
                    {selectedPlan.clinicalAssessment.assessmentType} –{' '}
                    {formatDate(selectedPlan.clinicalAssessment.assessedAt)}
                  </p>
                )}
              </section>

              <section className="treatment-card">
                <div className="treatment-section-heading">
                  <div>
                    <h2>Treatment goals</h2>
                    <p>Track progress against the intended outcomes.</p>
                  </div>
                </div>

                {selectedPlan.goals.length === 0 ? (
                  <p>No goals recorded.</p>
                ) : (
                  <div className="treatment-record-list">
                    {selectedPlan.goals.map((goal) => (
                      <article className="treatment-record" key={goal.id}>
                        <div>
                          <h3>{goal.description}</h3>
                          {goal.targetOutcome && (
                            <p>Target: {goal.targetOutcome}</p>
                          )}
                          <small>
                            Target date: {formatDate(goal.targetDate)}
                          </small>
                          {goal.achievedAt && (
                            <small>
                              Achieved: {formatDate(goal.achievedAt)}
                            </small>
                          )}
                        </div>

                        {canManage &&
                        !['COMPLETED', 'DISCONTINUED'].includes(
                          selectedPlan.status,
                        ) ? (
                          <label>
                            Progress
                            <select
                              value={goal.status}
                              disabled={saving}
                              onChange={(event) =>
                                void handleGoalStatus(
                                  selectedPlan,
                                  goal.id,
                                  event.target.value as TreatmentGoalStatus,
                                )
                              }
                            >
                              {goalStatuses.map((status) => (
                                <option key={status} value={status}>
                                  {statusLabel(status)}
                                </option>
                              ))}
                            </select>
                          </label>
                        ) : (
                          <span className="treatment-goal-status">
                            {statusLabel(goal.status)}
                          </span>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className="treatment-card">
                <div className="treatment-section-heading">
                  <div>
                    <h2>Interventions</h2>
                    <p>Planned rehabilitation activities.</p>
                  </div>
                </div>

                {selectedPlan.interventions.length === 0 ? (
                  <p>No interventions recorded.</p>
                ) : (
                  <div className="treatment-record-list">
                    {selectedPlan.interventions.map((item) => (
                      <article className="treatment-record" key={item.id}>
                        <div>
                          <h3>{item.interventionType}</h3>
                          <p>{item.description}</p>
                          <div className="treatment-intervention-meta">
                            {item.dosage && <span>Dosage: {item.dosage}</span>}
                            {item.frequency && (
                              <span>Frequency: {item.frequency}</span>
                            )}
                            {item.durationMinutes && (
                              <span>
                                Duration: {item.durationMinutes} minutes
                              </span>
                            )}
                          </div>
                          {item.notes && <small>{item.notes}</small>}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className="treatment-card">
                <div className="treatment-section-heading">
                  <div>
                    <h2>Treatment reviews</h2>
                    <p>Document progress and clinical decisions.</p>
                  </div>
                </div>

                {selectedPlan.reviews.length === 0 ? (
                  <p>No reviews recorded yet.</p>
                ) : (
                  <div className="treatment-record-list">
                    {selectedPlan.reviews.map((review) => (
                      <article className="treatment-record" key={review.id}>
                        <div>
                          <h3>{statusLabel(review.outcome)}</h3>
                          <small>
                            Reviewed {formatDate(review.reviewedAt)}
                            {review.reviewer?.displayName
                              ? ` by ${review.reviewer.displayName}`
                              : ''}
                          </small>
                          <p>{review.progressSummary}</p>
                          {review.recommendations && (
                            <p>
                              <strong>Recommendations:</strong>{' '}
                              {review.recommendations}
                            </p>
                          )}
                          {review.nextReviewDate && (
                            <small>
                              Next review: {formatDate(review.nextReviewDate)}
                            </small>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {canManage &&
                  !['COMPLETED', 'DISCONTINUED'].includes(
                    selectedPlan.status,
                  ) && (
                    <form
                      className="treatment-review-form"
                      onSubmit={handleAddReview}
                    >
                      <h3>Record a review</h3>

                      <div className="treatment-form-grid">
                        <label>
                          Outcome
                          <select
                            value={reviewOutcome}
                            onChange={(event) =>
                              setReviewOutcome(
                                event.target.value as TreatmentReviewOutcome,
                              )
                            }
                          >
                            {reviewOutcomes.map((outcome) => (
                              <option key={outcome} value={outcome}>
                                {statusLabel(outcome)}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label>
                          Next review date
                          <input
                            type="date"
                            value={reviewNextDate}
                            onChange={(event) =>
                              setReviewNextDate(event.target.value)
                            }
                          />
                        </label>
                      </div>

                      <label>
                        Progress summary *
                        <textarea
                          rows={3}
                          value={progressSummary}
                          onChange={(event) =>
                            setProgressSummary(event.target.value)
                          }
                          required
                        />
                      </label>

                      <label>
                        Recommendations
                        <textarea
                          rows={3}
                          value={recommendations}
                          onChange={(event) =>
                            setRecommendations(event.target.value)
                          }
                        />
                      </label>

                      <button type="submit" disabled={saving}>
                        {saving ? 'Saving...' : 'Save review'}
                      </button>
                    </form>
                  )}
              </section>
            </>
          )}

          {!showCreateForm && !selectedPlan && !loading && (
            <section className="treatment-card treatment-no-selection">
              <h2>No treatment plan selected</h2>
              <p>
                {canManage
                  ? 'Create a treatment plan to begin managing this patient’s rehabilitation.'
                  : 'There are no treatment plans available for this patient.'}
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setShowCreateForm(true)}
                >
                  Create treatment plan
                </button>
              )}
            </section>
          )}
        </div>
      </section>
    </main>
  );
}