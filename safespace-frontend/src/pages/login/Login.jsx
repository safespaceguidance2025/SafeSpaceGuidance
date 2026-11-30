import axios from "axios";
import { useState, useEffect, useContext } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useGoogleReCaptcha } from "react-google-recaptcha-v3";
import { getCookie, UserContext, API_BASE } from "../../UserContext.jsx";
import logo from "../../assets/logo.png";
import emailIcon from "../../assets/email.png";
import passwordIcon from "../../assets/password.png";
import VisitorLogBook from "../visitor_logbook/VisitorLogBook.jsx";
import { AdminProvider } from "../../AdminContext.jsx";

function Login({ onLoginSuccess }) {
  const { executeRecaptcha } = useGoogleReCaptcha();
  useEffect(() => {
    document.title = "Login | SafeSpace";
  }, []);

  const navigate = useNavigate();
  const location = useLocation();
  const { setUser } = useContext(UserContext);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!executeRecaptcha) {
        throw new Error("reCAPTCHA not loaded. Please refresh the page.");
      }

      const recaptchaToken = await executeRecaptcha("login");

      const res = await axios.post(
        `${API_BASE}/accounts/signin/`,
        { email, password, recaptcha_token: recaptchaToken },
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res;
    },
    onSuccess: (res) => {
      if (res.data && res.data.success) {
        setUser?.(res.data.user);
        onLoginSuccess?.(res.data.user);

        // If non-superuser and admission_year is not set, force them to set it first
        const user = res.data.user;
        if (!user.is_superuser && (user.admission_year === null || user.admission_year === undefined)) {
          navigate('/set_admission_year');
        } else {
          const destination = user && user.is_superuser ? '/admin' : '/dashboard';
          navigate(destination);
        }
      } else {
        setError(res?.data?.detail || "Unexpected response from server.");
      }
    },
    onError: (err) => {
      console.error(err);
      if (err.response) {
        const data = err.response.data;
        if (data.errors) {
          const errorMessages = [];
          for (const [field, messages] of Object.entries(data.errors)) {
            if (Array.isArray(messages)) {
              errorMessages.push(`${field}: ${messages.join(" ")}`);
            } else {
              errorMessages.push(`${field}: ${messages}`);
            }
          }
          setError(errorMessages.join(" | "));
        } else if (data.detail) {
          setError(String(data.detail));
        }
      } else if (err.request && !err.response) {
        setError("Please check your internet connection.");
      } else {
        setError("Server error. Please try again.");
      }
    },
    onSettled: () => {
      setLoading(false);
    },
  });

  // Check for error from OAuth callback
  useEffect(() => {
    if (location.state?.error) {
      setError(location.state.error);
    }
  }, [location]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!email) {
      setError("Email is required");
      setLoading(false);
      return;
    }
    if (!password) {
      setError("Password is required");
      setLoading(false);
      return;
    }

    mutation.mutate();
  };

  const handleGoogleLogin = () => {
    // Redirect to Django's Google OAuth URL
    window.location.href = `${API_BASE}/accounts/google/login/`;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 px-4 py-8 sm:px-6 lg:px-8 font-['Poppins']">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 sm:p-8 md:p-10 border border-green-100">
        {/* Logo */}
        <div className="flex justify-center mb-4">
          <div
            className="border-4 border-green-400 rounded-full shadow-lg overflow-hidden bg-white flex items-center justify-center"
            style={{ width: "96px", height: "96px" }}
          >
            <img
              src={logo}
              className="w-full h-full object-cover"
              alt="SafeSpace logo"
            />
          </div>
        </div>

        {/* Title */}
        <h1 className="text-center text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
          Welcome to SafeSpace
        </h1>
        <p className="text-center text-sm text-gray-600 mb-6">
          Sign in to continue
        </p>

        <form onSubmit={handleLogin} className="space-y-4">
          {/* Email Field */}
          <div>
            <label className="block text-center text-xs font-semibold text-green-700 mb-2">
              Email
            </label>
            <div className="relative">
              <img
                src={emailIcon}
                className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 opacity-85"
                alt="email"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                required
                placeholder="you@example.com"
                autoComplete="off"
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-12 pr-4 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 transition"
              />
            </div>
          </div>

          {/* Password Field */}
          <div>
            <label className="block text-center text-xs font-semibold text-green-700 mb-2">
              Password
            </label>
            <div className="relative">
              <img
                src={passwordIcon}
                className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 opacity-85"
                alt="password"
              />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
                required
                placeholder="••••••••"
                autoComplete="off"
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-12 pr-12 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 transition"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 hover:bg-green-50 rounded transition"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-5 h-5 text-green-600"
                  >
                    <path
                      d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle
                      cx="12"
                      cy="12"
                      r="3"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-5 h-5 text-green-600"
                  >
                    <path
                      d="M3 3l18 18"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M9.88 9.88A3 3 0 0114.12 14.12"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M1.94 12.09a16.8 16.8 0 011.77-2.47C6.2 5.92 9.88 4 12 4c2.12 0 5.8 1.92 8.29 5.62.63.93 1.09 1.84 1.5 2.45"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="text-red-600 text-sm text-center bg-red-50 p-3 rounded-lg">
              {error}
            </div>
          )}

          {/* Sign In Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-3 rounded-xl shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>

          {/* Divider */}
          <div className="relative flex items-center justify-center my-6">
            <div className="border-t border-green-200 flex-grow"></div>
            <span className="px-4 text-sm font-semibold text-green-500">
              OR
            </span>
            <div className="border-t border-green-200 flex-grow"></div>
          </div>

          {/* Google Sign In Button */}
          <button
            type="button"
            className="w-full bg-white text-gray-900 border-2 border-green-200 font-medium py-3 rounded-xl flex items-center justify-center gap-3 hover:bg-green-50 hover:border-green-300 transition-all duration-200"
            onClick={handleGoogleLogin}
          >
            <svg
              aria-label="Google logo"
              width="20"
              height="20"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 512 512"
            >
              <g>
                <path d="m0 0H512V512H0" fill="#fff"></path>
                <path
                  fill="#34a853"
                  d="M153 292c30 82 118 95 171 60h62v48A192 192 0 0190 341"
                ></path>
                <path
                  fill="#4285f4"
                  d="m386 400a140 175 0 0053-179H260v74h102q-7 37-38 57"
                ></path>
                <path
                  fill="#fbbc02"
                  d="m90 341a208 200 0 010-171l63 49q-12 37 0 73"
                ></path>
                <path
                  fill="#ea4335"
                  d="m153 219c22-69 116-109 179-50l55-54c-78-75-230-72-297 55"
                ></path>
              </g>
            </svg>
            <span>Continue with Google</span>
          </button>
        </form>

        {/* Footer Links */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-sm mt-6 pt-4 border-t border-green-100">
          <Link
            to="/forgot_password"
            className="font-semibold text-green-600 hover:text-green-700 transition-colors duration-200"
          >
            Forgot Password?
          </Link>
          <div className="flex items-center gap-1 text-gray-600">
            <span>New to SafeSpace?</span>
            <Link
              to="/signup"
              className="font-semibold text-green-600 hover:text-green-700 transition-colors duration-200"
            >
              Sign up
            </Link>
          </div>
        </div>
      </div>

      {/* Visitor Log Book Drawer Tab (left side) */}
      {!drawerOpen && (
        <button
          aria-label="Open visitor logbook"
          onClick={() => setDrawerOpen(true)}
          className="fixed left-0 top-1/2 z-40 -translate-y-1/2 bg-green-600 text-white rounded-r-full p-3 shadow-lg hover:bg-green-700 transition-colors"
          style={{ transform: "translateY(-50%)" }}
        >
          <svg
            className="w-5 h-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
          >
            <path
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 6l6 6-6 6"
            />
          </svg>
        </button>
      )}

      <div
        className={`fixed inset-0 z-50 pointer-events-${
          drawerOpen ? "auto" : "none"
        }`}
        aria-hidden={!drawerOpen}
      >
        <div
          className={`absolute inset-0 bg-black/40 transition-opacity ${
            drawerOpen ? "opacity-100" : "opacity-0"
          }`}
          onClick={() => setDrawerOpen(false)}
        />

        <aside
          className={`absolute top-0 left-0 h-full overflow-auto transform transition-transform duration-300 ${
            drawerOpen ? "translate-x-0" : "-translate-x-full"
          } w-full bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50`}
        >
          {drawerOpen && (
            <button
              aria-label="Close visitor logbook"
              onClick={() => setDrawerOpen(false)}
              className="fixed left-0 top-1/2 z-40 -translate-y-1/2 bg-green-600 text-white rounded-r-full p-3 shadow-lg hover:bg-green-700 transition-colors"
              style={{ transform: "translateY(-50%)" }}
            >
              <svg
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
              >
                <path
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 6l-6 6 6 6"
                />
              </svg>
            </button>
          )}

          <div className="h-full p-6 md:p-8">
            <AdminProvider>
              <VisitorLogBook />
            </AdminProvider>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default Login;
