
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import {
  getPrograms,
  type ExerciseProgram,
} from '../lib/programs-api';
import './ProgramsPage.css';

export default function ProgramsPage() {
  const { organizationId = '' } = useParams();
  const { organizations } = useAuth();

  const membership = organizations.find(
    (item) => item.organization.id === organizationId,
  );

  const canManage = Boolean(
    membership &&
      membership.status === 'ACTIVE' &&
      ['OWNER', 'CLINIC_ADMIN', 'PHYSIOTHERAPIST'].includes(
        membership.role,
      ),
  );

  const [programs, setPrograms] = useState<ExerciseProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadPrograms() {
      if (!organizationId || !membership) {
        setLoading(false);
        return;
      }

      try {
        const result = await getPrograms(organizationId);

        if (!cancelled) {
          setPrograms(result);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not load exercise programs.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadPrograms();

    return () => {
      cancelled = true;
    };
  }, [organizationId, membership]);

  if (!membership || membership.status !== 'ACTIVE') {
    return (
      <main className="programs-page">
        <h1>Exercise programs</h1>
        <p>You do not have access to this clinic.</p>
      </main>
    );
  }

  const publishedCount = programs.filter((program) =>
    program.versions?.some((version) => Boolean(version.publishedAt)),
  ).length;

  const draftCount = programs.filter((program) => {
    const latestVersion = program.versions?.[0];
    return latestVersion && !latestVersion.publishedAt;
  }).length;

  return (
    <main className="programs-page">
      <header className="programs-header">
        <div>
          <p className="programs-eyebrow">
            Physionest / Clinical tools
          </p>
          <h1>Exercise programs</h1>
          <p>{membership.organization.name}</p>
        </div>

        {canManage && (
          <Link
            className="program-primary-button"
            to={`/organizations/${organizationId}/programs/new`}
          >
            + Create program
          </Link>
        )}
      </header>

      {error && (
        <p className="program-message error" role="alert">
          {error}
        </p>
      )}

      <section className="program-statistics">
        <article>
          <span>Total programs</span>
          <strong>{programs.length}</strong>
        </article>

        <article>
          <span>Programs with a published version</span>
          <strong>{publishedCount}</strong>
        </article>

        <article>
          <span>Programs with an unpublished latest version</span>
          <strong>{draftCount}</strong>
        </article>
      </section>

      <section className="program-list-section">
        <div className="program-section-heading">
          <div>
            <h2>Clinic programs</h2>
            <p>Exercise programs created for this organization.</p>
          </div>
        </div>

        {loading ? (
          <p>Loading exercise programs...</p>
        ) : programs.length === 0 ? (
          <div className="program-empty-state">
            <h3>No exercise programs yet</h3>
            <p>
              Create a program by selecting exercises from your
              clinic exercise library.
            </p>

            {canManage && (
              <Link
                className="program-primary-button"
                to={`/organizations/${organizationId}/programs/new`}
              >
                Create your first program
              </Link>
            )}
          </div>
        ) : (
          <div className="program-grid">
            {programs.map((program) => {
              const latestVersion = program.versions?.[0];
              const itemCount =
                latestVersion?._count?.items ??
                latestVersion?.items?.length ??
                0;

              return (
                <article className="program-card" key={program.id}>
                  <div className="program-card-top">
                    <span className="program-version">
                      {latestVersion
                        ? `Version ${latestVersion.version}`
                        : 'No version'}
                    </span>

                    <span
                      className={
                        latestVersion?.publishedAt
                          ? 'program-status published'
                          : 'program-status draft'
                      }
                    >
                      {latestVersion?.publishedAt
                        ? 'Published'
                        : 'Draft'}
                    </span>
                  </div>

                  <h3>{program.title}</h3>

                  <p className="program-description">
                    {program.description || 'No description provided.'}
                  </p>

                  <div className="program-card-details">
                    <span>
                      <strong>Exercises:</strong> {itemCount}
                    </span>

                    <span>
                      <strong>Created by:</strong>{' '}
                      {program.createdBy?.displayName || 'Unknown'}
                    </span>
                  </div>

                  <div className="program-card-actions">
                    <Link
                      to={`/organizations/${organizationId}/programs/${program.id}`}
                    >
                      View program
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
