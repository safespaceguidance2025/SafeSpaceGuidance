import { useEffect, useState } from "react";
import axios from "axios";
import { API_BASE, getCookie } from "../UserContext.jsx";
import adduserIcon from "../assets/add-user.png";
import { useMutation, useQueryClient } from "@tanstack/react-query";

function AddStaffModal({ isOpen, onClose }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dob, setDob] = useState("");
  const [sex, setSex] = useState("");
  const [phone, setPhone] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isOpen) {
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setFirstName("");
      setMiddleName("");
      setLastName("");
      setDob("");
      setSex("");
      setPhone("");
      setError("");
      setSuccess("");
      setLoading(false);
    }
  }, [isOpen]);

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await axios.post(
        `${API_BASE}/system_configuration/create_admin_account/`,
        {
          email,
          password,
          first_name: firstName,
          middle_name: middleName,
          last_name: lastName,
          dob,
          sex,
          phone,
        },
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res;
    },
    onSuccess: (res) => {
      if (res?.data?.success) {
        setSuccess("Successfully created staff account.");
        setEmail("");
        setPassword("");
        setConfirmPassword("");
        setFirstName("");
        setMiddleName("");
        setLastName("");
        setDob("");
        setSex("");
        setPhone("");
        queryClient.invalidateQueries(["staff_accounts"]);
      } else {
        setError(res?.data?.detail || "Unexpected server response.");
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

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    if (!email) return setError("Email is required");
    if (!password) return setError("Password is required");
    if (!firstName) return setError("First name is required");
    if (!lastName) return setError("Last name is required");
    if (!dob) return setError("Date of birth is required");
    if (!sex) return setError("Sex is required");
    if (!phone) return setError("Phone number is required");

    if (password !== confirmPassword) {
      return setError("Passwords do not match");
    }

    mutation.mutate();
  };

  if (!isOpen) return null;

  return (
    <div
      id="add-staff-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl p-8 sm:p-10 md:p-12 border border-green-100 max-h-[95vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close add staff modal"
          className="absolute top-4 right-4 p-2 rounded-lg text-gray-600 hover:bg-gray-100"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
        </button>
        <div className="flex flex-col items-center mb-4">
          <div
            className="border-4 border-green-400 rounded-full shadow-lg overflow-hidden bg-white flex items-center justify-center mb-4"
            style={{ width: 88, height: 88 }}
          >
            <img
              src={adduserIcon}
              alt="add staff"
              className="w-10 h-10 object-contain"
            />
          </div>
          <h2 className="text-center text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
            Add Staff
          </h2>
          <p className="text-center text-sm text-gray-600 max-w-2xl">
            Create a staff account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-green-700 mb-2">
                First Name
              </label>
              <input
                value={firstName}
                onChange={(e) => {
                  setFirstName(e.target.value);
                  setSuccess("");
                  setError("");
                }}
                required
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-4 pr-4 text-sm focus:ring-2 focus:ring-green-400 text-black"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-green-700 mb-2">
                Middle Name
              </label>
              <input
                value={middleName}
                onChange={(e) => {
                  setMiddleName(e.target.value);
                  setSuccess("");
                  setError("");
                }}
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-4 pr-4 text-sm focus:ring-2 focus:ring-green-400 text-black"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-green-700 mb-2">
                Last Name
              </label>
              <input
                value={lastName}
                onChange={(e) => {
                  setLastName(e.target.value);
                  setSuccess("");
                  setError("");
                }}
                required
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-4 pr-4 text-sm focus:ring-2 focus:ring-green-400 text-black"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-green-700 mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setSuccess("");
                  setError("");
                }}
                required
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-4 pr-4 text-sm focus:ring-2 focus:ring-green-400 text-black"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-green-700 mb-2">
                Date of Birth
              </label>
              <input
                type="date"
                value={dob}
                onChange={(e) => {
                  setDob(e.target.value);
                  setSuccess("");
                  setError("");
                }}
                required
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-3 pr-3 text-sm focus:ring-2 focus:ring-green-400 text-black"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-green-700 mb-2">
                Sex
              </label>
              <select
                value={sex}
                onChange={(e) => {
                  setSex(e.target.value);
                  setSuccess("");
                  setError("");
                }}
                required
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-3 pr-3 text-sm focus:ring-2 focus:ring-green-400 text-black"
              >
                <option value="">Select sex</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-green-700 mb-2">
                Phone
              </label>
              <input
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setSuccess("");
                  setError("");
                }}
                required
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-4 pr-4 text-sm focus:ring-2 focus:ring-green-400 text-black"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-green-700 mb-2">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setSuccess("");
                  setError("");
                }}
                required
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-4 pr-12 text-sm focus:ring-2 focus:ring-green-400 text-black"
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

          <div>
            <label className="block text-xs font-semibold text-green-700 mb-2">
              Confirm Password
            </label>
            <div className="relative">
              <input
                type={showConfirm ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setSuccess("");
                  setError("");
                }}
                required
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-4 pr-12 text-sm focus:ring-2 focus:ring-green-400 text-black"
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

          {error && (
            <div className="text-red-600 text-sm text-center bg-red-50 p-3 rounded-lg">
              {error}
            </div>
          )}
          {success && (
            <div className="text-green-700 text-sm text-center bg-green-50 p-3 rounded-lg">
              {success}
            </div>
          )}

          <div className="pt-2 border-t border-green-100 mt-4">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-3 rounded-xl shadow-lg transition-all duration-200"
            >
              {loading ? "Creating Account..." : "Create Staff"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddStaffModal;
