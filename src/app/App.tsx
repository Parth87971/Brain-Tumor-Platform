import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router';
import { AppProvider, useApp } from './context/AppContext';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DoctorDashboard } from './pages/DoctorDashboard';
import { PatientsPage } from './pages/PatientsPage';
import UploadScanPage from './pages/UploadScanPage';
import HistoryPage from './pages/HistoryPage';
import { PatientDashboard } from './pages/PatientDashboard';
import { Toaster } from './components/ui/sonner';

function ProtectedRoute({ children, allowedRole }: { children: React.ReactNode; allowedRole?: 'Doctor' | 'Patient' }) {
  const { user } = useApp();

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (allowedRole && user.role !== allowedRole) {
    return <Navigate to={user.role === 'Doctor' ? '/doctor' : '/patient'} replace />;
  }

  return <>{children}</>;
}

function AppRoutes() {
  const { user } = useApp();

  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={user ? <Navigate to={user.role === 'Doctor' ? '/doctor' : '/patient'} replace /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to={user.role === 'Doctor' ? '/doctor' : '/patient'} replace /> : <RegisterPage />} />

      {/* Doctor Routes */}
      <Route path="/doctor" element={<ProtectedRoute allowedRole="Doctor"><DoctorDashboard /></ProtectedRoute>} />
      <Route path="/doctor/patients" element={<ProtectedRoute allowedRole="Doctor"><PatientsPage /></ProtectedRoute>} />
      <Route path="/doctor/upload" element={<ProtectedRoute allowedRole="Doctor"><UploadScanPage /></ProtectedRoute>} />
      <Route path="/doctor/history" element={<ProtectedRoute allowedRole="Doctor"><HistoryPage /></ProtectedRoute>} />

      {/* Patient Routes */}
      <Route path="/patient" element={<ProtectedRoute allowedRole="Patient"><PatientDashboard /></ProtectedRoute>} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <Router>
      <AppProvider>
        <AppRoutes />
        <Toaster position="top-right" richColors />
      </AppProvider>
    </Router>
  );
}