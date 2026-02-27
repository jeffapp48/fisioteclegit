import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Home from '@/pages/Home'
import LoginPage from '@/pages/Login'
import SetupPage from '@/pages/Setup'
import UsersPage from '@/pages/Users'
import ProfessionalsPage from '@/pages/Professionals'
import ServicesPage from '@/pages/Services'
import RoomsPage from '@/pages/Rooms'
import PatientsPage from '@/pages/Patients'
import SchedulePage from '@/pages/Schedule'
import ClinicalFormsPage from '@/pages/ClinicalForms'
import AppointmentClinicalPage from '@/pages/AppointmentClinical'
import FinancePage from '@/pages/Finance'
import PatientDetailPage from '@/pages/PatientDetail'
import ReportsPage from '@/pages/Reports'
import AuditPage from '@/pages/Audit'
import Protected from '@/components/Protected'

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/setup" element={<SetupPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/users"
          element={
            <Protected>
              <UsersPage />
            </Protected>
          }
        />
        <Route
          path="/professionals"
          element={
            <Protected>
              <ProfessionalsPage />
            </Protected>
          }
        />
        <Route
          path="/services"
          element={
            <Protected>
              <ServicesPage />
            </Protected>
          }
        />
        <Route
          path="/rooms"
          element={
            <Protected>
              <RoomsPage />
            </Protected>
          }
        />
        <Route
          path="/patients"
          element={
            <Protected>
              <PatientsPage />
            </Protected>
          }
        />
        <Route
          path="/patients/:patientId"
          element={
            <Protected>
              <PatientDetailPage />
            </Protected>
          }
        />
        <Route
          path="/schedule"
          element={
            <Protected>
              <SchedulePage />
            </Protected>
          }
        />
        <Route
          path="/clinical/forms"
          element={
            <Protected>
              <ClinicalFormsPage />
            </Protected>
          }
        />
        <Route
          path="/appointments/:appointmentId/clinical"
          element={
            <Protected>
              <AppointmentClinicalPage />
            </Protected>
          }
        />
        <Route
          path="/finance"
          element={
            <Protected>
              <FinancePage />
            </Protected>
          }
        />
        <Route
          path="/reports"
          element={
            <Protected>
              <ReportsPage />
            </Protected>
          }
        />
        <Route
          path="/audit"
          element={
            <Protected>
              <AuditPage />
            </Protected>
          }
        />
      </Routes>
    </Router>
  )
}
