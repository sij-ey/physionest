import { Link } from 'react-router-dom';

interface RoleDashboardProps {
  role: string;
  organizationId?: string;
  organizationName?: string;
}

interface DashboardAction {
  title: string;
  description: string;
  path?: string;
}

const roleContent: Record<
  string,
  { heading: string; description: string; actions: DashboardAction[] }
> = {
  OWNER: {
    heading: 'Clinic owner workspace',
    description:
      'Oversee clinic access and manage your organization.',
    actions: [
      {
        title: 'Invite staff',
        description: 'Invite administrators, physiotherapists, and assistants.',
        path: 'staff-invitations',
      },
      {
        title: 'Clinic administration',
        description: 'The clinic management workspace will be added next.',
      },
    ],
  },
  CLINIC_ADMIN: {
    heading: 'Clinic administration',
    description:
      'Manage authorized clinic operations and staff access.',
    actions: [
      {
        title: 'Invite staff',
        description: 'Invite staff to this clinic.',
        path: 'staff-invitations',
      },
      {
        title: 'Staff management',
        description: 'Review and manage clinic memberships in a later phase.',
      },
    ],
  },
  PHYSIOTHERAPIST: {
    heading: 'Physiotherapist workspace',
    description:
      'Manage your assigned patients and their exercise programs.',
    actions: [
      {
        title: 'Patient care',
        description: 'Manage patients assigned to your care.',
        path: 'patients',
      },
      {
        title: 'Exercise library',
        description: 'Create and maintain exercises for your clinic.',
        path: 'exercises',
      },
      {
        title: 'Exercise programs',
        description: 'Prepare and assign patient exercise programs.',
        path: 'programs',
      },
    ],
  },
  ASSISTANT: {
    heading: 'Clinical support workspace',
    description:
      'Access the support functions permitted by your clinic role.',
    actions: [
      {
        title: 'Patient support',
        description: 'Authorized patient support workflows will be added next.',
      },
    ],
  },
  PATIENT: {
    heading: 'My physiotherapy',
    description:
      'Access your prescribed exercises and track your recovery activities.',
    actions: [
      {
        title: 'My exercise programs',
        description: 'View assigned programs and record exercise completion.',
        path: '/patient/assignments',
      },
      {
        title: 'My progress',
        description: 'Review your completion history and feedback.',
      },
    ],
  },
};

export default function RoleDashboard({
  role,
  organizationId,
  organizationName,
}: RoleDashboardProps) {
  const content = roleContent[role];

  if (!content) {
    return (
      <section>
        <h2>Workspace unavailable</h2>
        <p>
          Your account does not have a recognized workspace role.
          Contact your clinic administrator if you believe this is incorrect.
        </p>
      </section>
    );
  }

  return (
    <section aria-label={`${role} dashboard`}>
      <h2>{content.heading}</h2>
      <p>{content.description}</p>

      {organizationName && <p>Clinic: {organizationName}</p>}

      <div className="dashboard-actions">
        {content.actions.map((action) => {
          const path =
            action.path === 'staff-invitations' && organizationId
              ? `/organizations/${organizationId}/staff-invitations`
              : action.path === 'exercises' && organizationId
                ? `/organizations/${organizationId}/exercises`
                : action.path === 'patients' && organizationId
                  ? `/organizations/${organizationId}/patients`
                  : action.path === 'programs' && organizationId
                    ? `/organizations/${organizationId}/programs`
                    : action.path?.startsWith('/')
                      ? action.path
                      : undefined;

          return (
            <article className="dashboard-action" key={action.title}>
              <h3>{action.title}</h3>
              <p>{action.description}</p>

              {path ? (
                <Link to={path}>Open</Link>
              ) : (
                <span>Coming in the next implementation phase</span>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
