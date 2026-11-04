
import { type FormEvent, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import {
  archiveExercise,
  createExercise,
  getExercises,
  updateExercise,
  type CreateExerciseInput,
  type Exercise,
  type ExerciseDifficulty,
} from '../lib/exercises-api';
import './ExerciseLibraryPage.css';

const emptyForm: CreateExerciseInput = {
  title: '',
  description: '',
  instructions: '',
  bodyRegion: '',
  difficulty: 'BEGINNER',
  equipment: '',
};

export default function ExerciseLibraryPage() {
  const { organizationId = '' } = useParams();
  const { organizations } = useAuth();

  const membership = organizations.find(
    (item) => item.organization.id === organizationId,
  );

  const canManage = Boolean(
    membership &&
      membership.status === 'ACTIVE' &&
      ['OWNER', 'CLINIC_ADMIN', 'PHYSIOTHERAPIST'].includes(membership.role),
  );

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [form, setForm] = useState<CreateExerciseInput>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');


  useEffect(() => {
    let cancelled = false;

    async function fetchExercises() {
      if (!organizationId) {
        setLoading(false);
        return;
      }

      try {
        const result = await getExercises(organizationId);

        if (!cancelled) {
          setExercises(result);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not load exercises.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchExercises();

    return () => {
      cancelled = true;
    };
  }, [organizationId]);


  function updateField<K extends keyof CreateExerciseInput>(
    field: K,
    value: CreateExerciseInput[K],
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function startEditing(exercise: Exercise) {
    setEditingId(exercise.id);
    setForm({
      title: exercise.title,
      description: exercise.description ?? '',
      instructions: exercise.instructions,
      bodyRegion: exercise.bodyRegion ?? '',
      difficulty: exercise.difficulty,
      equipment: exercise.equipment ?? '',
    });
    setSuccess('');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const input: CreateExerciseInput = {
        title: form.title.trim(),
        description: form.description?.trim() || undefined,
        instructions: form.instructions.trim(),
        bodyRegion: form.bodyRegion?.trim() || undefined,
        difficulty: form.difficulty,
        equipment: form.equipment?.trim() || undefined,
      };

      if (editingId) {
        await updateExercise(organizationId, editingId, input);
        setSuccess('Exercise updated successfully.');
      } else {
        await createExercise(organizationId, input);
        setSuccess('Exercise added to the library.');
      }

      resetForm();
      const result = await getExercises(organizationId);
      setExercises(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save the exercise.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive(exercise: Exercise) {
    const confirmed = window.confirm(
      `Archive "${exercise.title}"? It will no longer be available for new programs.`,
    );

    if (!confirmed) return;

    setError('');
    setSuccess('');

    try {
      await archiveExercise(organizationId, exercise.id);

      const result = await getExercises(organizationId);
      setExercises(result);

      setSuccess('Exercise archived.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not archive exercise.',
      );
    }
  }

  const visibleExercises = exercises.filter((exercise) =>
    showArchived
      ? exercise.status === 'ARCHIVED'
      : exercise.status === 'ACTIVE',
  );

  if (!membership) {
    return (
      <main className="exercise-library">
        <h1>Exercise library</h1>
        <p>You do not have access to this clinic.</p>
      </main>
    );
  }

  return (
    <main className="exercise-library">
      <header className="exercise-library-header">
        <div>
          <p className="exercise-eyebrow">Physionest / Clinical tools</p>
          <h1>Exercise library</h1>
          <p>{membership.organization.name}</p>
        </div>
      </header>

      {error && <p className="exercise-message error" role="alert">{error}</p>}
      {success && <p className="exercise-message success" role="status">{success}</p>}

      {canManage && (
        <section className="exercise-form-panel">
          <h2>{editingId ? 'Edit exercise' : 'Add an exercise'}</h2>

          <form onSubmit={handleSubmit} className="exercise-form">
            <label>
              Exercise title
              <input
                value={form.title}
                onChange={(event) => updateField('title', event.target.value)}
                maxLength={150}
                required
              />
            </label>

            <label>
              Description
              <textarea
                value={form.description ?? ''}
                onChange={(event) => updateField('description', event.target.value)}
                rows={2}
              />
            </label>

            <label>
              Instructions
              <textarea
                value={form.instructions}
                onChange={(event) => updateField('instructions', event.target.value)}
                rows={5}
                required
              />
            </label>

            <div className="exercise-form-grid">
              <label>
                Body region
                <input
                  value={form.bodyRegion ?? ''}
                  onChange={(event) => updateField('bodyRegion', event.target.value)}
                  placeholder="e.g. Shoulder"
                />
              </label>

              <label>
                Difficulty
                <select
                  value={form.difficulty}
                  onChange={(event) =>
                    updateField(
                      'difficulty',
                      event.target.value as ExerciseDifficulty,
                    )
                  }
                >
                  <option value="BEGINNER">Beginner</option>
                  <option value="INTERMEDIATE">Intermediate</option>
                  <option value="ADVANCED">Advanced</option>
                </select>
              </label>
            </div>

            <label>
              Equipment
              <input
                value={form.equipment ?? ''}
                onChange={(event) => updateField('equipment', event.target.value)}
                placeholder="e.g. Resistance band"
              />
            </label>

            <div className="exercise-form-actions">
              <button type="submit" disabled={saving}>
                {saving
                  ? 'Saving…'
                  : editingId
                    ? 'Save changes'
                    : 'Add exercise'}
              </button>

              {editingId && (
                <button type="button" onClick={resetForm}>
                  Cancel editing
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      <section className="exercise-list-section">
        <div className="exercise-list-heading">
          <div>
            <h2>Clinic exercises</h2>
            <p>{visibleExercises.length} exercise(s)</p>
          </div>

          <label className="archived-toggle">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(event) => setShowArchived(event.target.checked)}
            />
            Show archived
          </label>
        </div>

        {loading ? (
          <p>Loading exercise library…</p>
        ) : visibleExercises.length === 0 ? (
          <p>No exercises found in this section.</p>
        ) : (
          <div className="exercise-list">
            {visibleExercises.map((exercise) => (
              <article className="exercise-card" key={exercise.id}>
                <div className="exercise-card-heading">
                  <h3>{exercise.title}</h3>
                  <span>{exercise.difficulty}</span>
                </div>

                {exercise.description && <p>{exercise.description}</p>}
                <p>{exercise.instructions}</p>

                <dl>
                  {exercise.bodyRegion && (
                    <>
                      <dt>Body region</dt>
                      <dd>{exercise.bodyRegion}</dd>
                    </>
                  )}
                  {exercise.equipment && (
                    <>
                      <dt>Equipment</dt>
                      <dd>{exercise.equipment}</dd>
                    </>
                  )}
                  <dt>Status</dt>
                  <dd>{exercise.status}</dd>
                </dl>

                {canManage && exercise.status === 'ACTIVE' && (
                  <div className="exercise-card-actions">
                    <button
                      type="button"
                      onClick={() => startEditing(exercise)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleArchive(exercise)}
                    >
                      Archive
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
