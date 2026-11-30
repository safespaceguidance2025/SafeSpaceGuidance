import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useGoogleReCaptcha } from "react-google-recaptcha-v3";
import axios from "axios";
import { getCookie, API_BASE } from "../../UserContext.jsx";
import back from "../../assets/back.png";
import emailIcon from "../../assets/email.png";
import { useMutation, useQuery } from "@tanstack/react-query";

function ForgotPassword() {
  const { executeRecaptcha } = useGoogleReCaptcha();
  useEffect(() => {
    document.title = "Forgot Password | SafeSpace";
  }, []);

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const mutation = useMutation({
    mutationFn: async () => {
      // Get reCAPTCHA token
      if (!executeRecaptcha) {
        throw new Error("reCAPTCHA not loaded. Please refresh the page.");
      }

      const recaptchaToken = await executeRecaptcha("forgot_password");

      const resp = await axios.post(
        `${API_BASE}/accounts/forgot_password/`,
        { email, recaptcha_token: recaptchaToken },
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return resp;
    },
    onSuccess: (resp) => {
      if (resp.data && resp.data.success) {
        // Backend returned success
        setSuccessMessage(resp.data.message);
        setError("");
      }
    },
    onError: (err) => {
      // Backend returned an error response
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage(""); // Clear previous success message
    if (!email) return setError("Email is required");

    setLoading(true);

    mutation.mutate();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 px-4 py-8 sm:px-6 lg:px-8 font-['Poppins']">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 sm:p-8 md:p-10 border border-green-100">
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
        <h1 className="text-center text-2xl sm:text-3xl font-bold mb-8 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
          Forgot Password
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
                  setSuccessMessage("");
                }}
                required
                placeholder="you@example.com"
                autoComplete="off"
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-12 pr-4 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 transition"
              />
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

          {/* Verify Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-3 rounded-xl shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
            >
              {loading
                ? "Verifying email..."
                : successMessage
                ? "Didn't get your reset email? Tap here to resend it"
                : "Verify email"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ForgotPassword;
