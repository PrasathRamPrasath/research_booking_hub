import type { ReactNode } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Resources from './pages/Resources';
import Bookings from './pages/Bookings';
import AvailabilityCalendar from './pages/AvailabilityCalendar';
import Approvals from './pages/Approvals';
import BookingHistory from './pages/BookingHistory';
import AIAssistant from './pages/AIAssistant';
import Analytics from './pages/Analytics';
import Directory from './pages/Directory';

const withLayout = (element: ReactNode) => <AppLayout>{element}</AppLayout>;

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>{withLayout(<Dashboard />)}</ProtectedRoute>
        }
      />
      <Route
        path="/resources"
        element={
          <ProtectedRoute>{withLayout(<Resources />)}</ProtectedRoute>
        }
      />
      <Route
        path="/bookings"
        element={
          <ProtectedRoute>{withLayout(<Bookings />)}</ProtectedRoute>
        }
      />
      <Route
        path="/calendar"
        element={
          <ProtectedRoute>{withLayout(<AvailabilityCalendar />)}</ProtectedRoute>
        }
      />
      <Route
        path="/approvals"
        element={
          <ProtectedRoute roles={['admin']}>{withLayout(<Approvals />)}</ProtectedRoute>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedRoute>{withLayout(<BookingHistory />)}</ProtectedRoute>
        }
      />
      <Route
        path="/ai-assistant"
        element={
          <ProtectedRoute>{withLayout(<AIAssistant />)}</ProtectedRoute>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedRoute roles={['admin']}>{withLayout(<Analytics />)}</ProtectedRoute>
        }
      />
      <Route
        path="/directory"
        element={
          <ProtectedRoute roles={['admin', 'faculty']}>{withLayout(<Directory />)}</ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
