import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/auth/LoginPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import PatientsPage from './pages/patients/PatientsPage';
import DoctorsPage from './pages/doctors/DoctorsPage';
import AppointmentsPage from './pages/appointments/AppointmentsPage';
import OPDPage from './pages/opd/OPDPage';
import IPDPage from './pages/ipd/IPDPage';
import MedicalRecordsPage from './pages/medical_records/MedicalRecordsPage';
import PharmacyPage from './pages/pharmacy/PharmacyPage';
import LaboratoryPage from './pages/laboratory/LaboratoryPage';
import RadiologyPage from './pages/radiology/RadiologyPage';
import BillingPage from './pages/billing/BillingPage';
import InventoryPage from './pages/inventory/InventoryPage';
import StaffPage from './pages/staff/StaffPage';
import ReportsPage from './pages/reports/ReportsPage';
import NotificationsPage from './pages/notifications/NotificationsPage';
import SettingsPage from './pages/dashboard/SettingsPage';
import DashboardLayout from './layouts/DashboardLayout';
import ProtectedRoute from './routes/ProtectedRoute';

function WithLayout({ children }) {
  return (
    <ProtectedRoute>
      <DashboardLayout>{children}</DashboardLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<LoginPage initialMode="forgot" />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/dashboard" element={<WithLayout><DashboardPage /></WithLayout>} />
        <Route path="/patients" element={<WithLayout><PatientsPage /></WithLayout>} />
        <Route path="/doctors" element={<WithLayout><DoctorsPage /></WithLayout>} />
        <Route path="/appointments" element={<WithLayout><AppointmentsPage /></WithLayout>} />
        <Route path="/opd" element={<WithLayout><OPDPage /></WithLayout>} />
        <Route path="/ipd" element={<WithLayout><IPDPage /></WithLayout>} />
        <Route path="/medical-records" element={<WithLayout><MedicalRecordsPage /></WithLayout>} />
        <Route path="/pharmacy" element={<WithLayout><PharmacyPage /></WithLayout>} />
        <Route path="/laboratory" element={<WithLayout><LaboratoryPage /></WithLayout>} />
        <Route path="/radiology" element={<WithLayout><RadiologyPage /></WithLayout>} />
        <Route path="/billing" element={<WithLayout><BillingPage /></WithLayout>} />
        <Route path="/inventory" element={<WithLayout><InventoryPage /></WithLayout>} />
        <Route path="/staff" element={<WithLayout><StaffPage /></WithLayout>} />
        <Route path="/reports" element={<WithLayout><ReportsPage /></WithLayout>} />
        <Route path="/notifications" element={<WithLayout><NotificationsPage /></WithLayout>} />
        <Route path="/settings" element={<WithLayout><SettingsPage /></WithLayout>} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
