import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useGoogleReCaptcha } from "react-google-recaptcha-v3";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { getCookie, API_BASE } from "../../UserContext.jsx";
import back from "../../assets/back.png";
import emailIcon from "../../assets/email.png";
import passwordIcon from "../../assets/password.png";

function Signup() {
  const { executeRecaptcha } = useGoogleReCaptcha();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    document.title = "Signup | SafeSpace";
  }, []);

  // Cooldown timer effect
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => {
        setResendCooldown(resendCooldown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const mutation = useMutation({
    mutationFn: async () => {
      // Get reCAPTCHA token
      if (!executeRecaptcha) {
        throw new Error("reCAPTCHA not loaded. Please refresh the page.");
      }

      const recaptchaToken = await executeRecaptcha("signup");

      const resp = await axios.post(
        `${API_BASE}/accounts/signup/`,
        { email, password, recaptcha_token: recaptchaToken },
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return resp;
    },
    // Backend returned success
    onSuccess: (resp) => {
      if (resp.data && resp.data.success) {
        setSuccessMessage(resp.data.message);
        setPassword("");
        setConfirmPassword("");
        setError("");
      } else {
        setError(resp?.data?.detail || "Unexpected response from server.");
      }
    },
    // Backend returned an error response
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

  // resending verification email
  const resendMutation = useMutation({
    mutationFn: async () => {
      if (!executeRecaptcha) {
        throw new Error("reCAPTCHA not loaded. Please refresh the page.");
      }

      const recaptchaToken = await executeRecaptcha("resend_verification");

      const r = await axios.post(
        `${API_BASE}/accounts/resend_verification/`,
        { email, recaptcha_token: recaptchaToken },
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return r;
    },
    onSuccess: (r) => {
      if (r.data && r.data.success) {
        setSuccessMessage(r.data.message);
        setResendCooldown(60);
        setError("");
        queryClient.invalidateQueries(["user"]);
      } else {
        setError("Failed to resend verification.");
      }
    },
    onError: (e) => {
      console.error(e);
      if (e.response) {
        const data = e.response.data;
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
      } else if (e.request && !e.response) {
        setError("Please check your internet connection.");
      } else {
        setError("Server error. Please try again.");
      }
    },
    onSettled: () => {
      setIsResending(false);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    if (!email) return setError("Email is required");
    if (!password) return setError("Password is required");
    if (password !== confirmPassword) return setError("Passwords do not match");

    setLoading(true);

    mutation.mutate();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 px-4 py-8 sm:px-6 lg:px-8 font-['Poppins']">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-green-100 p-6 sm:p-8 md:p-10">
        {/* Back Button */}
        <div className="mb-6">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-sm font-medium text-green-600 hover:text-green-700 transition-colors"
          >
            <img src={back} alt="back" className="w-4 h-4" />
            <span>Back to sign in</span>
          </Link>
        </div>

        {/* Title */}
        <h1 className="text-center text-2xl sm:text-3xl font-bold mb-8 bg-gradient-to-r from-green-600 to-emerald-600 text-transparent bg-clip-text">
          Create your account
        </h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email Field */}
          <div>
            <label className="block text-center text-xs font-semibold text-green-700 mb-2">
              Email
            </label>
            <div className="relative">
              <img
                src={emailIcon}
                className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 opacity-85"
                alt="email icon"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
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
                alt="password icon"
              />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
                placeholder="Min. 8 characters"
                autoComplete="new-password"
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-12 pr-12 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 transition"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 hover:bg-green-50 rounded transition"
                onClick={() => setShowPassword((s) => !s)}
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

          {/* Confirm Password Field */}
          <div>
            <label className="block text-center text-xs font-semibold text-green-700 mb-2">
              Confirm Password
            </label>
            <div className="relative">
              <img
                src={passwordIcon}
                className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 opacity-85"
                alt="password icon"
              />
              <input
                type={showConfirm ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setError("");
                }}
                placeholder="Re-enter password"
                autoComplete="new-password"
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-12 pr-12 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 transition"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 hover:bg-green-50 rounded transition"
                onClick={() => setShowConfirm((s) => !s)}
                aria-label={
                  showConfirm
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
              >
                {showConfirm ? (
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

          {/* Success Message */}
          {successMessage && (
            <div
              className="text-green-700 text-sm text-center bg-green-50 p-3 rounded-lg"
              role="status"
              aria-live="polite"
            >
              {successMessage}
            </div>
          )}

          {/* Resend Verification */}
          {successMessage && (
            <div className="text-center text-sm text-gray-600">
              <span>Didn't get your verification email? </span>
              <button
                type="button"
                className="font-semibold text-green-600 hover:text-green-700 underline disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                disabled={!email || resendCooldown > 0 || isResending}
                onClick={() => {
                  setError("");
                  setIsResending(true);
                  resendMutation.mutate();
                }}
              >
                {isResending
                  ? "Sending..."
                  : resendCooldown > 0
                  ? `Wait ${resendCooldown}s`
                  : "Tap here to resend it."}
              </button>
            </div>
          )}

          {/* Create Account Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-3 rounded-xl shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
            >
              {loading ? "Creating account..." : "Create account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Signup;
