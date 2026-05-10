import { Suspense, lazy, type ComponentType } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import App from "../App";
import RequireAuth from "../auth/RequireAuth";
import PublicOnlyRoute from "../auth/PublicOnlyRoute";

function RouteLoadingFallback() {
  return (
    <div className="route-loader" role="status" aria-live="polite">
      جارٍ تحميل الصفحة...
    </div>
  );
}

function lazyRoute(importer: () => Promise<{ default: ComponentType }>) {
  const LazyPage = lazy(importer);
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <LazyPage />
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    path: "/login",
    element: (
      <PublicOnlyRoute>
        {lazyRoute(() => import("../pages/LoginPage"))}
      </PublicOnlyRoute>
    ),
  },
  {
    path: "/",
    element: (
      <RequireAuth>
        <App />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: "dashboard", element: lazyRoute(() => import("../pages/HomePage")) },
      { path: "dashboard/today", element: lazyRoute(() => import("../pages/DashboardTodayPage")) },
      { path: "dashboard/appointments", element: lazyRoute(() => import("../pages/DashboardAppointmentsPage")) },
      { path: "dashboard/visits", element: lazyRoute(() => import("../pages/DashboardVisitsPage")) },
      { path: "dashboard/doctors", element: lazyRoute(() => import("../pages/DashboardDoctorsPage")) },
      { path: "dashboard/clinics", element: lazyRoute(() => import("../pages/DashboardClinicsPage")) },
      { path: "dashboard/performance", element: lazyRoute(() => import("../pages/DashboardPerformancePage")) },
      { path: "reports", element: lazyRoute(() => import("../pages/ReportsPage")) },
      { path: "reports/appointments", element: lazyRoute(() => import("../pages/ReportsAppointmentsPage")) },
      { path: "reports/visits", element: lazyRoute(() => import("../pages/ReportsVisitsPage")) },
      { path: "reports/patients", element: lazyRoute(() => import("../pages/ReportsPatientsPage")) },
      { path: "reports/doctors", element: lazyRoute(() => import("../pages/ReportsDoctorsPage")) },
      { path: "reports/clinics", element: lazyRoute(() => import("../pages/ReportsClinicsPage")) },
      { path: "reports/performance", element: lazyRoute(() => import("../pages/ReportsPerformancePage")) },
      { path: "reports/patients/:id/print", element: lazyRoute(() => import("../pages/ReportsPatientPrintPage")) },
      { path: "reports/doctors/:id/print", element: lazyRoute(() => import("../pages/ReportsDoctorPrintPage")) },
      { path: "reports/clinics/:id/print", element: lazyRoute(() => import("../pages/ReportsClinicPrintPage")) },
      { path: "reports/reception/daily", element: lazyRoute(() => import("../pages/ReportsDailyReceptionPage")) },
      { path: "reports/appointments/no-show", element: lazyRoute(() => import("../pages/ReportsNoShowPage")) },
      { path: "reports/visits/follow-up", element: lazyRoute(() => import("../pages/ReportsFollowUpDuePage")) },
      { path: "clinics", element: lazyRoute(() => import("../pages/ClinicsPage")) },
      { path: "clinics/:id", element: lazyRoute(() => import("../pages/ClinicDetailsPage")) },
      { path: "doctors", element: lazyRoute(() => import("../pages/DoctorsPage")) },
      { path: "doctor-schedules", element: lazyRoute(() => import("../pages/DoctorSchedulesPage")) },
      { path: "doctors/:id/schedule", element: lazyRoute(() => import("../pages/DoctorSchedulePage")) },
      { path: "doctors/:id", element: lazyRoute(() => import("../pages/DoctorDetailsPage")) },
      { path: "patients", element: lazyRoute(() => import("../pages/PatientsPage")) },
      { path: "appointments", element: lazyRoute(() => import("../pages/AppointmentsPage")) },
      { path: "appointments/:id", element: lazyRoute(() => import("../pages/AppointmentDetailsPage")) },
      { path: "users", element: lazyRoute(() => import("../pages/UsersPage")) },
      { path: "users/:id", element: lazyRoute(() => import("../pages/UserDetailsPage")) },
      { path: "profile", element: lazyRoute(() => import("../pages/ProfilePage")) },
      { path: "patient-visits", element: lazyRoute(() => import("../pages/PatientVisitsPage")) },
      { path: "patients/:id/visits", element: lazyRoute(() => import("../pages/PatientVisitsByPatientPage")) },
      { path: "patients/:id", element: lazyRoute(() => import("../pages/PatientDetailsPage")) },
      { path: "specialties", element: lazyRoute(() => import("../pages/SpecialtiesPage")) },
    ],
  },
]);
