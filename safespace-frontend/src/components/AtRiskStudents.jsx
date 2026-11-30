import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { API_BASE } from "../UserContext.jsx";

function AtRiskStudents() {
    const {
        data: analyticsData,
        isLoading,
        error,
        refetch
    } = useQuery({
        queryKey: ["evaluationAnalytics"],
        queryFn: async () => {
            const res = await axios.get(
                `${API_BASE}/evaluation/get-evaluation-analytics/`,
                { withCredentials: true }
            );
            return res.data;
        },
        refetchInterval: 3000,
        staleTime: 2000,
    });

    const analytics = analyticsData?.data;
    const atRiskStudents = analytics?.at_risk_students || [];
    const summary = analytics?.summary || {};

    if (isLoading) {
        return (
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">At-Risk Students</h2>
                <div className="flex items-center justify-center py-12">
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
        );
    }

    if (error) {
        return (
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">At-Risk Students</h2>
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
                    <p className="text-red-600 font-semibold mb-4">Failed to load analytics</p>
                    <button
                        onClick={() => refetch()}
                        className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                    >
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    if (!analytics || atRiskStudents.length === 0) {
        return (
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">At-Risk Students</h2>
                <div className="text-center py-12">
                    <svg
                        className="w-16 h-16 mx-auto text-green-500 mb-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                    </svg>
                    <p className="text-gray-600 text-lg font-semibold">No students at risk</p>
                    <p className="text-gray-500 text-sm mt-2">All students are doing well</p>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
            {/* Header with Summary */}
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900">At-Risk Students</h2>
                <div className="flex gap-4">
                    <div className="text-center">
                        <div className="text-2xl font-bold text-red-600">{summary.high_risk_count || 0}</div>
                        <div className="text-xs text-gray-600">High Risk</div>
                    </div>
                    <div className="text-center">
                        <div className="text-2xl font-bold text-orange-600">{summary.medium_risk_count || 0}</div>
                        <div className="text-xs text-gray-600">Medium Risk</div>
                    </div>
                </div>
            </div>

            {/* At-Risk Students List */}
            <div className="space-y-4">
                {atRiskStudents.map((student) => (
                    <div
                        key={student.user_id}
                        className={`border-l-4 rounded-lg p-5 ${student.risk_level === "high"
                            ? "border-red-500 bg-red-50"
                            : "border-orange-500 bg-orange-50"
                            }`}
                    >
                        {/* Student Info */}
                        <div className="flex items-start justify-between mb-3">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">{student.name.toUpperCase()}</h3>
                                <p className="text-sm text-gray-600">{student.email}</p>
                            </div>
                            <span
                                className={`px-3 py-1 rounded-full text-xs font-bold ${student.risk_level === "high"
                                    ? "bg-red-600 text-white"
                                    : "bg-orange-600 text-white"
                                    }`}
                            >
                                {student.risk_level === "high" ? "HIGH RISK" : "MEDIUM RISK"}
                            </span>
                        </div>

                        {/* Breakdown Stats - Single Line */}
                        <div className="bg-white rounded-lg p-3 mb-3">
                            <div className="flex items-center justify-between text-sm">
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold text-green-600">😊 Healthy:</span>
                                    <span className="font-bold text-green-600">{student.breakdown.healthy}</span>
                                    <span className="text-gray-500">({student.percentages.healthy}%)</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold text-yellow-600">🙂 Reacting:</span>
                                    <span className="font-bold text-yellow-600">{student.breakdown.reacting}</span>
                                    <span className="text-gray-500">({student.percentages.reacting}%)</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold text-orange-600">😐 Injured:</span>
                                    <span className="font-bold text-orange-600">{student.breakdown.injured}</span>
                                    <span className="text-gray-500">({student.percentages.injured}%)</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold text-red-600">😢 Ill:</span>
                                    <span className="font-bold text-red-600">{student.breakdown.ill}</span>
                                    <span className="text-gray-500">({student.percentages.ill}%)</span>
                                </div>
                            </div>
                        </div>

                        {/* Risk Reasons */}
                        <div className="bg-white rounded-lg p-3">
                            <p className="text-xs font-semibold text-gray-700 mb-1">Risk Indicators:</p>
                            <ul className="text-sm text-gray-600 space-y-1">
                                {student.risk_reasons.map((reason, idx) => (
                                    <li key={idx} className="flex items-start">
                                        <span className="text-red-500 mr-2">•</span>
                                        <span>{reason}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Date Range */}
                        <div className="mt-3 pt-3 border-t border-gray-200">
                            <p className="text-xs text-gray-500">
                                Evaluations from {student.date_range.first_evaluation} to{" "}
                                {student.date_range.last_evaluation} ({student.total_evaluations} total)
                            </p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default AtRiskStudents;
