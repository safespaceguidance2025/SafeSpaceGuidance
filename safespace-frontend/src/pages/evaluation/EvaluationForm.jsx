import { useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import axios from "axios";
import { API_BASE } from "../../UserContext.jsx";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { UserContext } from "../../UserContext.jsx";
import { useContext } from "react";
import EvaluationTable from "../../components/EvaluationTable.jsx";

function EvaluationForm() {
  const { user } = useContext(UserContext);
  const [feeling, setFeeling] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const queryClient = useQueryClient();

  useEffect(() => {
    document.title = "Daily Check-in | SafeSpace";
  }, []);

  if (!user) return <Navigate to="/" replace />;

  // Fetch today's evaluation
  const { data: todayEvaluation, isLoading: loadingEvaluation } = useQuery({
    queryKey: ["todayEvaluation"],
    queryFn: async () => {
      try {
        console.log("Fetching today's evaluation...");
        const res = await axios.get(
          `${API_BASE}/evaluation/get-today-evaluations/`,
          { withCredentials: true }
        );
        console.log("Today's evaluation fetched:", res.data.data);
        return res.data.data;
      } catch (error) {
        console.log(
          "No evaluation found for today or error:",
          error.response?.data?.message || error.message
        );
        return null;
      }
    },
    refetchOnWindowFocus: false,
  });

  const isUpdate = todayEvaluation !== null;

  useEffect(() => {
    if (todayEvaluation) {
      setFeeling(todayEvaluation.eval_feeling);
    }
  }, [todayEvaluation]);

  const feelings = [
    { value: "HE", label: "😊 Healthy", emoji: "😊" },
    { value: "RE", label: "🙂 Reacting", emoji: "🙂" },
    { value: "IN", label: "😐 Injured", emoji: "😐" },
    { value: "IL", label: "😢 Ill", emoji: "😢" },
  ];

  const mutation = useMutation({
    mutationFn: async () => {
      const endpoint = isUpdate
        ? `${API_BASE}/evaluation/update-evaluation/`
        : `${API_BASE}/evaluation/submit-evaluation/`;

      const payload = isUpdate
        ? { eval_id: todayEvaluation.eval_id, eval_feeling: feeling }
        : { eval_feeling: feeling };

      console.log("API Call - Endpoint:", endpoint);
      console.log("API Call - Payload:", payload);

      const res = await axios.post(endpoint, payload, {
        withCredentials: true,
      });

      console.log("Create/Update Evaluation - Response:", res.data);
      return res.data;
    },
    onSuccess: (data) => {
      setSuccess(
        data.message ||
          `Feeling ${isUpdate ? "updated" : "submitted"} successfully!`
      );
      setError("");
      setLoading(false);
      console.log("Mutation Success - Data:", data);
      // Invalidate queries to refresh data
      queryClient.invalidateQueries(["todayEvaluation"]);
      queryClient.invalidateQueries(["userEvaluations"]);
      // Invalidate admin-side queries so changes are reflected immediately
      queryClient.invalidateQueries(["allEvaluations"]);
      queryClient.invalidateQueries(["allEvaluationsStats"]);
      queryClient.invalidateQueries(["evaluationAnalytics"]);
      // Reset form after a delay
      setTimeout(() => {
        setSuccess("");
      }, 3000);
    },
    onError: (err) => {
      setLoading(false);
      console.error("Mutation Error:", err);
      console.error("Mutation Error Response:", err.response?.data);
      if (err.response?.data?.errors) {
        const errors = err.response.data.errors;
        const firstError = Object.values(errors)[0];
        setError(Array.isArray(firstError) ? firstError[0] : firstError);
      } else {
        setError(
          err.response?.data?.message ||
            "Failed to submit evaluation. Please try again."
        );
      }
      setSuccess("");
    },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!feeling) {
      setError("Please select how you're feeling today.");
      return;
    }

    setLoading(true);
    mutation.mutate();
  };

  const getFeelingsMap = () => {
    const map = {};
    feelings.forEach((f) => {
      map[f.value] = f.label.replace(f.emoji + " ", "");
    });
    return map;
  };

  if (loadingEvaluation) {
    return (
      <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 font-['Poppins']">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-center py-20">
            <svg
              className="animate-spin h-10 w-10 text-green-600"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 font-['Poppins']"
      onClick={() => {
        if (feeling) {
          setFeeling("");
        }
      }}
    >
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8" onClick={(e) => e.stopPropagation()}>
          <h1 className="text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
            Daily Feeling Check-in
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            {isUpdate
              ? `Update how you're feeling today, ${
                  user.first_name || user.middle_name || user.last_name
                    ? `${user.first_name ?? ""} ${user.middle_name ?? ""} ${
                        user.last_name ?? ""
                      }`.trim()
                    : user.email
                }. Your wellness matters to us.`
              : `Share how you're feeling today, ${
                  user.first_name || user.middle_name || user.last_name
                    ? `${user.first_name ?? ""} ${user.middle_name ?? ""} ${
                        user.last_name ?? ""
                      }`.trim()
                    : user.email
                }. Your wellness matters to us.`}
          </p>
        </div>

        {/* Mental Health Continuum Info */}
        <div
          className="bg-white rounded-2xl shadow-lg border border-gray-100 mb-8"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4 text-center">
              Mental Health Continuum
            </h2>
            <p className="text-gray-700 mb-6 leading-relaxed">
              The mental health continuum is a range of well-being, having
              mental health and mental illness at the two extreme ends. There is
              a place for everyone on it, regardless of whether you have a
              mental health or mental illness. This reduces any stigma
              significantly because everyone experiences times in life when we
              are less or more healthy. So mental health status is not static;
              it dictates, there is a back-and-forth motion that signifies
              change. This means that anyone who is "healthy" can have times in
              their life when they are "reacting", and those who are "injured"
              have the ability to be "healthy".
            </p>

            <h3 className="text-xl font-bold text-gray-900 mb-6 text-center">
              Here's a guide to the Mental Health Continuum:
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
              {/* Healthy */}
              <div className="bg-green-50 border-2 border-green-500 rounded-xl p-6">
                <div className="flex justify-center mb-4">
                  <span className="text-5xl">😊</span>
                </div>
                <h4 className="text-xl font-bold text-green-700 text-center mb-4">
                  HEALTHY
                </h4>
                <ul className="text-sm text-gray-700 space-y-2 mb-4">
                  <li>• You have normal fluctuations in mood</li>
                  <li>• Normal sleep patterns</li>
                  <li>
                    • Physically well and full of energy that makes you socially
                    active
                  </li>
                  <li>• Consistent performance</li>
                </ul>
                <div className="border-t-2 border-green-300 pt-4">
                  <h5 className="font-bold text-green-700 mb-2">
                    ACTIONS TO TAKE:
                  </h5>
                  <ul className="text-xs text-gray-700 space-y-1">
                    <li>• Focus on the task at hand</li>
                    <li>• Recognize limits for work and self-care</li>
                    <li>• Stay optimistic and thankful</li>
                    <li>• Identify and resolve stressors</li>
                    <li>• Maintain healthy coping strategies</li>
                  </ul>
                </div>
              </div>

              {/* Reacting */}
              <div className="bg-yellow-50 border-2 border-yellow-500 rounded-xl p-6">
                <div className="flex justify-center mb-4">
                  <span className="text-5xl">🙂</span>
                </div>
                <h4 className="text-xl font-bold text-yellow-700 text-center mb-4">
                  REACTING
                </h4>
                <ul className="text-sm text-gray-700 space-y-2 mb-4">
                  <li>• Nervousness, irritability or anger</li>
                  <li>• Trouble sleeping</li>
                  <li>
                    • Declining energy, moods, muscle tension, or headaches
                  </li>
                  <li>• Procrastination and decreased social activity</li>
                </ul>
                <div className="border-t-2 border-yellow-300 pt-4">
                  <h5 className="font-bold text-yellow-700 mb-2">
                    ACTIONS TO TAKE:
                  </h5>
                  <ul className="text-xs text-gray-700 space-y-1">
                    <li>• Recognize limits</li>
                    <li>• Get adequate rest, food, and exercise</li>
                    <li>• Recognize and use healthy coping behaviors</li>
                    <li>• Identify and reduce stressors</li>
                  </ul>
                </div>
              </div>

              {/* Injured */}
              <div className="bg-orange-50 border-2 border-orange-500 rounded-xl p-6">
                <div className="flex justify-center mb-4">
                  <span className="text-5xl">😐</span>
                </div>
                <h4 className="text-xl font-bold text-orange-700 text-center mb-4">
                  INJURED
                </h4>
                <ul className="text-sm text-gray-700 space-y-2 mb-4">
                  <li>• Anxiety, anger, pervasive sadness or hopelessness</li>
                  <li>• Restlessness or disturbed sleep</li>
                  <li>• Fatigue, aches, and pains</li>
                  <li>• Decreased performance, procrastination</li>
                  <li>• Social avoidance or withdrawal</li>
                </ul>
                <div className="border-t-2 border-orange-300 pt-4">
                  <h5 className="font-bold text-orange-700 mb-2">
                    ACTIONS TO TAKE:
                  </h5>
                  <ul className="text-xs text-gray-700 space-y-1">
                    <li>• Identify and address issues impacting you</li>
                    <li>• Seek and maintain balance</li>
                    <li>• Talk with someone you trust</li>
                    <li>• Regain perspective</li>
                    <li>• Seek professional support or spiritual guidance</li>
                  </ul>
                </div>
              </div>

              {/* Ill */}
              <div className="bg-red-50 border-2 border-red-500 rounded-xl p-6">
                <div className="flex justify-center mb-4">
                  <span className="text-5xl">😢</span>
                </div>
                <h4 className="text-xl font-bold text-red-700 text-center mb-4">
                  ILL
                </h4>
                <ul className="text-sm text-gray-700 space-y-2 mb-4">
                  <li>• Excessive anxiety, easily enraged or depressed mood</li>
                  <li>• Unable to fall or stay asleep</li>
                  <li>• Exhaustion and physical illness</li>
                  <li>• Unable to perform duties or concentrate</li>
                  <li>• Isolation, avoiding social events</li>
                </ul>
                <div className="border-t-2 border-red-300 pt-4">
                  <h5 className="font-bold text-red-700 mb-2">
                    ACTIONS TO TAKE:
                  </h5>
                  <ul className="text-xs text-gray-700 space-y-1">
                    <li>• Seek consultation or therapy</li>
                    <li>• Seek support from healthcare providers</li>
                    <li>• Regain physical and emotional health</li>
                    <li>• Re-establish routines</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-gray-700">
              <p className="font-semibold mb-2">Remember:</p>
              <p>
                Remember that not every negative thought or feeling indicates an
                illness. We have to accept that our different ranges of emotions
                are a natural part of being human. Nobody stays in just one
                mental health state or spectrum forever. Our mental health
                exists on a continuum; it changes day by day, and this is okay.
                There is a whole world within you to explore and to understand.
              </p>
            </div>
          </div>
        </div>

        {/* Main Card */}
        <div
          className="bg-white rounded-2xl shadow-lg border border-gray-100"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-8">
            {/* Form */}
            <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()}>
              <div className="mb-8">
                <label className="block text-lg font-semibold text-gray-800 mb-2">
                  How are you feeling today?
                </label>
                {isUpdate && todayEvaluation && (
                  <p className="text-sm text-gray-600 mb-6">
                    Previously submitted:{" "}
                    <span className="font-semibold text-gray-800">
                      {getFeelingsMap()[todayEvaluation.eval_feeling]}
                    </span>
                  </p>
                )}
                <div className="space-y-3">
                  {feelings.map((f) => (
                    <label
                      key={f.value}
                      className={`flex items-center p-4 border-2 rounded-xl cursor-pointer transition-all ${
                        feeling === f.value
                          ? "border-green-500 bg-green-50"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setFeeling(f.value);
                        console.log("Feeling selected:", f.value);
                      }}
                    >
                      <input
                        type="radio"
                        name="feeling"
                        value={f.value}
                        checked={feeling === f.value}
                        onChange={() => {}} // Controlled by label onClick
                        className="sr-only"
                        disabled={loading}
                      />
                      <span className="text-3xl mr-3">{f.emoji}</span>
                      <span className="text-lg font-medium text-gray-800">
                        {f.label.replace(f.emoji + " ", "")}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Error Message */}
              {error && (
                <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded-lg text-sm">
                  {error}
                </div>
              )}

              {/* Success Message */}
              {success && (
                <div className="mb-4 p-3 bg-green-100 border border-green-400 text-green-700 rounded-lg text-sm">
                  {success}
                </div>
              )}

              {/* Buttons */}
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-8 py-3 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed shadow-md"
                  disabled={loading || !feeling}
                >
                  {loading ? (
                    <span className="flex items-center justify-center">
                      <svg
                        className="animate-spin h-5 w-5 mr-2"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        ></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                      Processing...
                    </span>
                  ) : isUpdate ? (
                    "Update Feeling"
                  ) : (
                    "Submit Feeling"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Evaluation History */}
        <div className="mt-12">
          <h2 className="text-2xl font-bold mb-4 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
            Your Evaluation History
          </h2>
          <EvaluationTable isAdmin={false} />
        </div>
      </div>
    </div>
  );
}

export default EvaluationForm;
