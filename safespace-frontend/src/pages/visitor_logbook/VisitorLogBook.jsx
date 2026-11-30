import { useState, useMemo, useContext } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useGoogleReCaptcha } from "react-google-recaptcha-v3";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminContext, API_BASE, getCookie } from "../../AdminContext.jsx";
import adduserIcon from "../../assets/add-user.png";
import crisisIcon from "../../assets/crisis.png";
import Restriction from "./Restriction.jsx";

// Fetch purpose of visit
const fetchPurposeVisit = async () => {
  const res = await axios.get(
    `${API_BASE}/visitor_logbook/get_purpose_visit/`,
    {
      withCredentials: true,
    }
  );
  return res.data.purpose_visit || [];
};

function VisitorLogBook() {
  const { executeRecaptcha } = useGoogleReCaptcha();

  const { user, logout } = useContext(AdminContext);
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.error("Logout failed:", err);
    } finally {
      navigate("/", { replace: true, state: { loggedOut: true } });
    }
  };

  const [fullName, setFullName] = useState("");
  const [program, setProgram] = useState("");
  const [purpose_visit_id, setPurposeVisitId] = useState("");
  const [description, setDescription] = useState("");

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const queryClient = useQueryClient();

  const {
    data: purposeVisit = [],
    isLoading: purposeVisitLoading,
    isError: purposeVisitError,
  } = useQuery({
    queryKey: ["purpose_visit"],
    queryFn: fetchPurposeVisit,
    staleTime: 1000 * 60,
    refetchOnWindowFocus: false,
  });

  const sortedPurposeVisit = useMemo(() => {
    if (!Array.isArray(purposeVisit)) return [];
    const etcIndex = purposeVisit.findIndex((p) => p.pv_name === "Etc...");
    if (etcIndex === -1) return purposeVisit;
    const etc = purposeVisit[etcIndex];
    const others = purposeVisit.filter((p) => p.pv_name !== "Etc...");
    return [...others, etc];
  }, [purposeVisit]);

  const isEtcSelected = useMemo(() => {
    if (!purpose_visit_id) return false;
    const selected = purposeVisit.find(
      (p) => String(p.pv_id) === String(purpose_visit_id)
    );
    return selected?.pv_name === "Etc...";
  }, [purposeVisit, purpose_visit_id]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!executeRecaptcha) {
        throw new Error("reCAPTCHA not loaded. Please refresh the page.");
      }

      const recaptchaToken = await executeRecaptcha("visitor_logbook");

      const res = await axios.post(
        `${API_BASE}/visitor_logbook/add_visitor_logbook/`,
        {
          fullName,
          program,
          purpose_visit_id,
          description,
          recaptcha_token: recaptchaToken,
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
        setSuccess("Submitted successfully.");
        setFullName("");
        setProgram("");
        setPurposeVisitId("");
        setDescription("");
        queryClient.invalidateQueries(["visitor_logbook"]);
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

    if (!fullName) return setError("Full name is required");
    if (!program) return setError("Program is required");
    if (!purpose_visit_id) return setError("Purpose of visit is required");

    mutation.mutate();
  };

  if (!user || !user.is_superuser) {
    return <Restriction />;
  }

  return (
    <div className="min-h-screen flex flex-col items-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 px-4 py-12 font-['Poppins']">
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl p-6 sm:p-8 md:p-10 border border-green-100">
        {/* Header */}
        <div className="flex flex-col items-center mb-4">
          {user && (
            <div className="w-full flex justify-end mb-3">
              <button
                onClick={handleLogout}
                aria-label="Logout"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 hover:shadow-sm transition-all duration-150"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  className="w-4 h-4"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M17 16l4-4m0 0l-4-4m4 4H7"
                  />
                </svg>
                <span className="text-sm font-medium">Logout</span>
              </button>
            </div>
          )}
          <div
            className="border-4 border-green-400 rounded-full shadow-lg overflow-hidden bg-white flex items-center justify-center mb-4"
            style={{ width: 88, height: 88 }}
          >
            <img
              src={adduserIcon}
              alt="visitor"
              className="w-10 h-10 object-contain"
            />
          </div>
          <h1 className="text-center text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
            Visitor Log Book
          </h1>
          <p className="text-center text-sm text-gray-600 max-w-2xl">
            Welcome! Please log for your visit.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {/* Full Name / Student ID */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-green-700 mb-2">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setError("");
                  setSuccess("");
                }}
                placeholder="Enter your full name"
                required
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-4 pr-4 text-sm focus:ring-2 focus:ring-green-400 text-black"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-green-700 mb-2">
                Program
              </label>
              <input
                type="text"
                value={program}
                onChange={(e) => {
                  setProgram(e.target.value);
                  setError("");
                  setSuccess("");
                }}
                placeholder="Enter your program"
                required
                className="w-full h-12 border-2 border-green-200 rounded-xl pl-4 pr-4 text-sm focus:ring-2 focus:ring-green-400 text-black"
              />
            </div>
          </div>

          {/* Purpose of Visit */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-green-700 mb-2">
                Purpose of Visit
              </label>
              <select
                value={purpose_visit_id}
                onChange={(e) => {
                  setPurposeVisitId(e.target.value);
                  setError("");
                  setSuccess("");
                }}
                required
                className="w-full max-w-[90vw] sm:max-w-full min-w-0 h-12 border-2 border-green-200 rounded-xl pl-4 pr-4 text-sm focus:ring-2 focus:ring-green-400 text-black"
              >
                <option value="">Select purpose of visit</option>
                {sortedPurposeVisit.map((pv) => (
                  <option key={pv.pv_id} value={pv.pv_id}>
                    {pv.pv_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Description */}
          {isEtcSelected && (
            <div>
              <label className="block text-xs font-semibold text-green-700 mb-2">
                Please Specify
              </label>
              <textarea
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setError("");
                  setSuccess("");
                }}
                required
                placeholder="Briefly describe the purpose of your visit."
                rows={4}
                className="w-full border-2 border-green-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-green-400 text-black"
              />
              <p className="text-sm text-gray-600 max-w-1xl">
                This helps our staff understand how to assist you better.
              </p>
            </div>
          )}

          {/* Messages */}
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

          {/* Submit */}
          <div className="pt-2 border-t border-green-100 mt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-3 rounded-xl shadow-lg transition-all duration-200 mt-4"
            >
              {loading ? "Submitting..." : "Submit"}
            </button>
          </div>
        </form>
      </div>

      {/* Info Cards*/}
      <div className="w-full flex justify-center mt-8 px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-4xl mx-auto">
          <div className="flex flex-wrap justify-center gap-6">
            <div className="flex flex-col items-center text-center p-6 rounded-xl bg-white shadow-md transform transition-transform duration-200 hover:-translate-y-1 hover:scale-105 hover:shadow-xl">
              <div className="border-4 border-blue-400 w-12 h-12 rounded-full bg-white flex items-center justify-center mb-3">
                <img src={adduserIcon} alt="walk-ins" className="w-6 h-6" />
              </div>
              <div className="text-sm font-semibold text-gray-700">
                Walk-ins Welcome
              </div>
              <div className="mt-2 text-sm font-medium text-gray-700">
                No appointment needed
              </div>
              <div className="mt-1 text-xs text-gray-500">
                Consultations and resource requests
              </div>
            </div>

            <div className="flex flex-col items-center text-center p-6 rounded-xl bg-white shadow-md transform transition-transform duration-200 hover:-translate-y-1 hover:scale-105 hover:shadow-xl">
              <div className="border-4 border-purple-400 w-12 h-12 rounded-full bg-white flex items-center justify-center mb-3">
                <img
                  src={crisisIcon}
                  alt="crisis support"
                  className="w-6 h-6"
                />
              </div>
              <div className="text-sm font-semibold text-gray-700">
                Crisis Support
              </div>
              <div className="mt-2 text-sm font-medium text-gray-700">
                Urgent matters are prioritized
              </div>
              <div className="mt-1 text-xs text-gray-500">
                Call 555-HELP for immediate assistance
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default VisitorLogBook;
