
import { useCallback, useEffect, useState } from 'react';
import { auth } from '../lib/firebase';
import './PatientAssignmentsPage.css';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1'
).replace(/\/$/, '');

interface ProgramItem {
  id: string;
  exerciseId?: string | null;
  title: string;
  instructions?: string | null;
  sets?: number | null;
  reps?: number | null;
  holdSeconds?: number | null;
  notes?: string | null;
}

interface Assignment {
  id: string;
  status: string;
  startDate: string;
  endDate?: string | null;
  programVersion?: {
    version: number;
    program?: { title: string };
    items: ProgramItem[];
  };
  completions?: {
    id: string;
    programItemId: string;
    status: string;
  }[];
}

async function apiRequest<T>(path: string, options: RequestInit = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in again.');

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
    const message = data?.message ?? 'The request could not be completed.';
    throw new Error(Array.isArray(message) ? message.join(', ') : message);
  }

  return data as T;
}

export default function PatientAssignmentsPage() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingItem, setSavingItem] = useState('');

  const loadAssignments = useCallback(async () => {
    setError('');

    try {
      const response = await apiRequest<
        Assignment[] | { assignments: Assignment[] }
      >('/patient/assignments');

      setAssignments(
        Array.isArray(response) ? response : response.assignments,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load your exercise programs.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  async function recordCompletion(
    assignmentId: string,
    itemId: string,
    status: 'COMPLETED' | 'SKIPPED',
  ) {
    setSavingItem(itemId);
    setError('');

    try {
      await apiRequest(
        `/patient/assignments/${encodeURIComponent(assignmentId)}/completions`,
        {
          method: 'POST',
          body: JSON.stringify({
            programItemId: itemId,
            status,
          }),
        },
      );

      await loadAssignments();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save your exercise record.',
      );
    } finally {
      setSavingItem('');
    }
  }

  if (loading) {
    return <main className="patient-programs">Loading your programs…</main>;
  }

  return (
    <main className="patient-programs">
      <h1>My exercise programs</h1>
      <p>Follow the instructions provided by your physiotherapist.</p>

      {error && <p role="alert">{error}</p>}

      {assignments.length === 0 && !error && (
        <section>
          <h2>No active assignments found</h2>
          <p>Your physiotherapist can assign an exercise program when ready.</p>
        </section>
      )}

      {assignments.map((assignment) => {
        const version = assignment.programVersion;
        const items = version?.items ?? [];

        return (
          <section className="patient-program" key={assignment.id}>
            <h2>{version?.program?.title ?? 'Prescribed exercise program'}</h2>
            <p>Status: {assignment.status}</p>
            <p>
              Start date:{' '}
              {assignment.startDate
                ? new Date(assignment.startDate).toLocaleDateString()
                : 'Not provided'}
            </p>

            {items.length === 0 ? (
              <p>No exercises were returned for this assignment.</p>
            ) : (
              items.map((item) => (
                <article className="patient-exercise" key={item.id}>
                  <h3>{item.title}</h3>
                  {item.instructions && <p>{item.instructions}</p>}

                  {item.sets != null && <p>Sets: {item.sets}</p>}
                  {item.reps != null && <p>Repetitions: {item.reps}</p>}
                  {item.holdSeconds != null && (
                    <p>Hold for: {item.holdSeconds} seconds</p>
                  )}
                  {item.notes && <p>Notes: {item.notes}</p>}

                  <div className="patient-exercise-actions">
                    <button
                      type="button"
                      disabled={Boolean(savingItem)}
                      onClick={() =>
                        void recordCompletion(
                          assignment.id,
                          item.id,
                          'COMPLETED',
                        )
                      }
                    >
                      {savingItem === item.id ? 'Saving…' : 'Completed'}
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(savingItem)}
                      onClick={() =>
                        void recordCompletion(
                          assignment.id,
                          item.id,
                          'SKIPPED',
                        )
                      }
                    >
                      Skip exercise
                    </button>
                  </div>
                </article>
              ))
            )}
          </section>
        );
      })}
    </main>
  );
}
