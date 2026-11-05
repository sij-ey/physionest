
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom';

import { AuthProvider } from './auth/AuthProvider';
import ProtectedRoute from './auth/ProtectedRoute';
import PlatformAdminRoute from './auth/PlatformAdminRoute';

import PlatformAdminLayout from './components/platform/PlatformAdminLayout';

import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import PasswordResetPage from './pages/PasswordResetPage';
import AcceptInvitationPage from './pages/AcceptInvitationPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import StaffInvitationsPage from './pages/StaffInvitationsPage';
import PatientAssignmentsPage from './pages/PatientAssignmentsPage';
import ExerciseLibraryPage from './pages/ExerciseLibraryPage';
import PlatformOverviewPage from './pages/platform/PlatformOverviewPage';
import OrganizationsPage from './pages/platform/OrganizationsPage';
import UsersPage from './pages/platform/UsersPage';
import MembershipsPage from './pages/platform/MembershipsPage';
import InvitationsPage from './pages/platform/InvitationsPage';
import AuditLogsPage from './pages/platform/AuditLogsPage';
import ProgramsPage from './pages/ProgramsPage';
import MyPatientsPage from './pages/MyPatientsPage';
import PatientAssessmentsPage from './pages/PatientAssessmentsPage';
import TreatmentPlansPage from './pages/TreatmentPlansPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<AuthPage />} />
          <Route
            path="/forgot-password"
            element={<PasswordResetPage />}
          />
          <Route
            path="/verify-email"
            element={<VerifyEmailPage />}
          />
          <Route
            path="/accept-invitation"
            element={<AcceptInvitationPage />}
          />

          {/* Platform admin routes */}
          <Route element={<PlatformAdminRoute />}>
            <Route path="/platform" element={<PlatformAdminLayout />}>
              <Route index element={<PlatformOverviewPage />} />

              <Route
                path="organizations"
                element={<OrganizationsPage />}
              />

              <Route
                path="users"
                element={<UsersPage />}
              />

              <Route
                path="memberships"
                element={<MembershipsPage />}
              />

              <Route
                path="invitations"
                element={<InvitationsPage />}
              />

              <Route
                path="audit-logs"
                element={<AuditLogsPage />}
              />
            </Route>
          </Route>

          {/* General authenticated routes */}
          <Route element={<ProtectedRoute />}>
            <Route
              path="/dashboard"
              element={<DashboardPage />}
            />

            <Route
              path="/organizations/:organizationId/staff-invitations"
              element={<StaffInvitationsPage />}
            />

            <Route
              path="/organizations/:organizationId/patients"
              element={<MyPatientsPage />}
            />

            <Route
              path="/organizations/:organizationId/patients/:patientId/assessments"
              element={<PatientAssessmentsPage />}
            />

            <Route
              path="/organizations/:organizationId/patients/:patientId/treatment-plans"
              element={<TreatmentPlansPage />}
            />

            <Route
              path="/patient/assignments"
              element={<PatientAssignmentsPage />}
            />

            <Route
              path="/organizations/:organizationId/exercises"
              element={<ExerciseLibraryPage />}
            />

            <Route
              path="/organizations/:organizationId/programs"
              element={<ProgramsPage />}
            />
          </Route>

          {/* Default routes */}
          <Route
            path="/"
            element={<Navigate to="/dashboard" replace />}
          />

          <Route
            path="*"
            element={<Navigate to="/dashboard" replace />}
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
