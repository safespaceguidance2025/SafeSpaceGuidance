import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";

// Public pages
import Login from "./pages/login/Login.jsx";
import GoogleCallback from "./pages/auth/GoogleCallback.jsx";
import Signup from "./pages/signup/Signup.jsx";
import ForgotPassword from "./pages/forgot_password/ForgotPassword.jsx";
import PasswordReset from "./pages/forgot_password/PasswordReset.jsx";
import DevDynamos from "./pages/the_team/DevDynamos.jsx";

// User pages
import UserDashboard from "./pages/dashboard/UserDashboard.jsx";
import Appointment from "./pages/appointment/Appointment.jsx";
import Profile from "./pages/profile/Profile.jsx";
import Settings from "./pages/settings/Settings.jsx";
import EvaluationForm from "./pages/evaluation/EvaluationForm.jsx";
import CourseYear from "./components/CourseYear.jsx";

// Admin pages
import AdminDashboard from "./pages/dashboard/AdminDashboard.jsx";
import AdminAppointment from "./pages/appointment/AdminAppointment.jsx";
import AdminSessionLogs from "./pages/session/AdminSession.jsx";
import ManageSystem from "./pages/system_configuration/ManageSystem.jsx";
import ManageStaff from "./pages/system_configuration/ManageStaff.jsx";
import ManageHours from "./pages/appointment/ManageHours.jsx";
import EvaluationAdmin from "./pages/evaluation/EvaluationAdmin.jsx";
import ManageUser from "./pages/system_configuration/ManageUser.jsx";

// Layouts
import UserLayout from "./layouts/UserLayout.jsx";
import AdminLayout from "./layouts/AdminLayout.jsx";

import ScrollToTop from "./components/ScrollToTop.jsx";

import { UserProvider, UserContext, API_BASE } from "./UserContext.jsx";
import { useEffect, useContext } from "react";
import axios from "axios";

function AppRoutes() {
  const { user, logout } = useContext(UserContext);

  // Ensure csrftoken cookie is set for SPA requests. This is a one-time call when routes mount.
  useEffect(() => {
    axios
      .get(`${API_BASE}/accounts/get_csrf/`, {
        withCredentials: true,
      })
      .catch(() => {});
  }, []);

  return (
    <Routes>
      {/* Public routes */}
      <Route
        path="/"
        element={
          user ? (
            user.is_superuser ? (
              <Navigate to="/admin" replace />
            ) : !user.admission_year ? (
              <Navigate to="/set_admission_year" replace />
            ) : (
              <Navigate to="/dashboard" replace />
            )
          ) : (
            <Login />
          )
        }
      />

      {/* OAuth callback route */}
      <Route path="/auth/google/callback" element={<GoogleCallback />} />

      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot_password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<PasswordReset />} />
      <Route
        path="/set_admission_year"
        element={user ? <CourseYear /> : <Navigate to="/" replace />}
      />

      {/* Protected User routes wrapped with UserLayout */}
      <Route element={<UserLayout user={user} onLogout={logout} />}>
        <Route
          path="/dashboard"
          element={user ? <UserDashboard /> : <Navigate to="/" replace />}
        />

        <Route
          path="/appointment"
          element={user ? <Appointment /> : <Navigate to="/" replace />}
        />

        <Route
          path="/evaluation"
          element={
            user ? (
              <EvaluationForm isOpen={true} />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />

        <Route
          path="/profile"
          element={user ? <Profile /> : <Navigate to="/" replace />}
        />

        <Route
          path="/settings"
          element={user ? <Settings /> : <Navigate to="/" replace />}
        />

        <Route
          path="/devdynamos"
          element={user ? <DevDynamos /> : <Navigate to="/" replace />}
        />
      </Route>

      {/* Protected Admin routes (superusers only) wrapped with AdminLayout */}
      <Route element={<AdminLayout user={user} onLogout={logout} />}>
        <Route
          path="/admin"
          element={
            user && user.is_superuser ? (
              <AdminDashboard />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />

        <Route
          path="/admin_appointment"
          element={
            user && user.is_superuser ? (
              <AdminAppointment />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />

        <Route
          path="/manage_hours"
          element={
            user && user.is_superuser ? (
              <ManageHours />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />

        <Route
          path="/admin_session_logs"
          element={
            user && user.is_superuser ? (
              <AdminSessionLogs />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />

        <Route
          path="/admin_evaluation"
          element={
            user && user.is_superuser ? (
              <EvaluationAdmin />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />

        <Route
          path="/admin_profile"
          element={
            user && user.is_superuser ? (
              <Profile />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />

        <Route
          path="/admin_settings"
          element={
            user && user.is_superuser ? (
              <Settings />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />

        <Route
          path="/admin_devdynamos"
          element={
            user && user.is_superuser ? (
              <DevDynamos />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />

        <Route
          path="/manage_system"
          element={
            user && user.is_superuser ? (
              <ManageSystem />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />

        <Route
          path="/manage_staff"
          element={
            user && user.is_superuser ? (
              <ManageStaff />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />

        <Route
          path="/manage_user"
          element={
            user && user.is_superuser ? (
              <ManageUser />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <UserProvider>
      <Router>
        <ScrollToTop />
        <AppRoutes />
      </Router>
    </UserProvider>
  );
}
