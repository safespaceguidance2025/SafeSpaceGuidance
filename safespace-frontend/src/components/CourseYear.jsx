import { useState, useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserContext, API_BASE, getCookie } from "../UserContext.jsx";
import logo from "../assets/logo.png";

function CourseYear() {
  const { user } = useContext(UserContext);
  const navigate = useNavigate();

  const [admissionYear, setAdmissionYear] = useState(
    user?.admission_year ?? ""
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);

  const queryClient = useQueryClient();

  useEffect(() => {
    document.title = "Set Course Year | SafeSpace";
  }, []);

  const admissionYearLabel = (val) => {
    return String(val) || "(none)";
  };

  const remainingYears = (() => {
    if (!admissionYear) return null;
    const currentYear = new Date().getFullYear();
    const totalAccessYears = 6;
    const usedYears = currentYear - Number(admissionYear);
    const rem = totalAccessYears - usedYears;
    if (Number.isNaN(rem)) return null;
    return Math.max(0, rem);
  })();

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await axios.post(
        `${API_BASE}/accounts/set_admission_year/`,
        { admission_year: Number(admissionYear) },
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries(["current_user"]);

      navigate("/dashboard");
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
    setError("");

    if (!admissionYear) {
      setError("Please select your enrollment year.");
      return;
    }

    setShowConfirm(true);
  };

  // Confirm and run mutation
  const handleConfirm = () => {
    setShowConfirm(false);
    setLoading(true);
    mutation.mutate();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 px-4 py-8 sm:px-6 lg:px-8 font-['Poppins']">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 sm:p-8 md:p-10 border border-green-100">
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

        <h2 className="text-center text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
          Select the year you are enrolled
        </h2>
        <p className="text-center text-sm text-gray-600 mb-6">
          Kindly select the year you first enrolled to proceed with SafeSpace.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-center text-xs font-semibold text-green-700 mb-2">
              Enrollment Year
            </label>
            <div className="relative">
              <select
                value={admissionYear}
                onChange={(e) => {
                  setAdmissionYear(e.target.value);
                  setError("");
                }}
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-4 pr-4 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-400 transition"
                required
              >
                <option value="">Select year</option>
                {(() => {
                  const years = [];
                  const current = new Date().getFullYear();
                  const min = current - 5;
                  for (let y = current; y >= min; y--) years.push(y);
                  return years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ));
                })()}
              </select>
            </div>
          </div>

          {error && (
            <div className="mx-auto w-full max-w-sm text-center text-red-600 text-sm bg-red-50 p-3 rounded-lg">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-3 rounded-xl shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
          >
            {loading ? "Saving..." : "Save and Continue"}
          </button>
        </form>
        {/* Confirmation modal (styled like ManageStaff) */}
        {showConfirm && (
          <div className="fixed inset-0 z-40 flex items-center justify-center">
            <div
              className="absolute inset-0 bg-black opacity-40 z-40"
              onClick={() => setShowConfirm(false)}
            />

            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="confirm-selection-title"
              className="relative bg-white rounded-lg shadow-lg w-11/12 max-w-md p-6 z-50"
            >
              <h3
                id="confirm-selection-title"
                className="text-lg font-semibold mb-2 text-gray-800"
              >
                Confirm Selection
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                You're about to set your{" "}
                <span className="font-semibold">admission year</span> to
                <span className="font-semibold">
                  {" "}
                  {admissionYearLabel(admissionYear)}{" "}
                </span>
                .
                {remainingYears !== null && (
                  <span>
                    {" "}
                    Once set you will have{" "}
                    <span className="font-semibold">{remainingYears}</span>{" "}
                    access {remainingYears === 1 ? "year" : "years"}.
                  </span>
                )}{" "}
                This action cannot be undone.
              </p>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowConfirm(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-sm hover:bg-gray-200"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={mutation.isLoading || loading}
                  className="px-4 py-2 rounded-xl bg-green-600 text-white text-sm hover:bg-green-700 disabled:opacity-60"
                >
                  {mutation.isLoading || loading
                    ? "Saving..."
                    : "Confirm and Save"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default CourseYear;
