import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { API_BASE } from "../UserContext.jsx";

function EvaluationTable({ isAdmin = false }) {
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    // Fetch evaluations based on user role
    const {
        data: evaluationsData,
        isLoading,
        error,
        refetch,
    } = useQuery({
        queryKey: isAdmin ? ["allEvaluations"] : ["userEvaluations"],
        queryFn: async () => {
            const endpoint = isAdmin
                ? `${API_BASE}/evaluation/get-all-evaluations/`
                : `${API_BASE}/evaluation/get-user-evaluations/`;

            const res = await axios.get(endpoint, {
                withCredentials: true,
            });
            console.log('All evaluations fetched:', res.data.data);
            return res.data;
        },
        refetchInterval: 3000,
        staleTime: 2000,
    });

    const evaluations = evaluationsData?.data || [];

    // Pagination logic
    const totalPages = Math.ceil(evaluations.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const currentEvaluations = evaluations.slice(startIndex, endIndex);

    const goToPage = (page) => {
        setCurrentPage(Math.max(1, Math.min(page, totalPages)));
    };

    // Feeling emoji and color mapping
    const getFeelingDisplay = (feeling) => {
        const feelings = {
            HE: { emoji: "😊", label: "Healthy", color: "text-green-600" },
            RE: { emoji: "🙂", label: "Reacting", color: "text-yellow-600" },
            IN: { emoji: "😐", label: "Injured", color: "text-orange-600" },
            IL: { emoji: "😢", label: "Ill", color: "text-red-600" },
        };
        return feelings[feeling] || { emoji: "❓", label: feeling, color: "text-gray-500" };
    };

    // Format date
    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    if (isLoading) {
        return (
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
                <span className="ml-3 text-gray-600 text-lg">Loading evaluations...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-white rounded-2xl shadow-lg p-12 text-center">
                <p className="text-red-600 text-lg mb-6">Failed to load evaluations</p>
                <button
                    onClick={() => refetch()}
                    className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-semibold shadow-md"
                >
                    Retry
                </button>
            </div>
        );
    }

    if (evaluations.length === 0) {
        return (
            <div className="bg-white rounded-2xl shadow-lg p-12 text-center">
                <p className="text-gray-600 text-xl font-semibold mb-2">No evaluations found</p>
                <p className="text-gray-500 text-base">
                    {isAdmin
                        ? "No users have submitted evaluations yet."
                        : "You haven't submitted any evaluations yet."}
                </p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-2xl shadow-lg overflow-hidden border border-gray-100">
            {/* Card Header */}
            <div className="bg-gradient-to-r from-green-600 to-green-500 px-6 py-5">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-bold text-white">
                            {evaluations.length === 1 ? "1 Entry" : `${evaluations.length} Entries`}
                        </h2>
                        <p className="text-green-100 text-sm mt-1">
                            Total evaluations recorded
                        </p>
                    </div>
                    <div className="bg-white/20 p-3 rounded-lg">
                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                    </div>
                </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
                <table className="w-full">
                    <thead className="bg-gray-50 border-b-2 border-gray-200">
                        <tr>
                            {isAdmin && (
                                <>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                        User
                                    </th>
                                </>
                            )}
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                Feeling
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                Date & Time
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                        {currentEvaluations.map((evaluation) => {
                            const feeling = getFeelingDisplay(evaluation.eval_feeling);
                            return (
                                <tr
                                    key={evaluation.eval_id}
                                    className="hover:bg-gray-50 transition-colors"
                                >
                                    {isAdmin && (
                                        <>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                {evaluation.user_fname + " " + evaluation.user_lname}
                                            </td>
                                        </>
                                    )}
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="flex items-center">
                                            <span className="text-2xl mr-2">{feeling.emoji}</span>
                                            <span className={`text-sm font-semibold ${feeling.color}`}>
                                                {feeling.label}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                        {formatDate(evaluation.eval_timestamp)}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="bg-gray-50 px-6 py-5 border-t border-gray-200">
                    <div className="flex items-center justify-between">
                        <div className="text-sm text-gray-600">
                            Showing {startIndex + 1} to {Math.min(endIndex, evaluations.length)} of{" "}
                            {evaluations.length}
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => goToPage(currentPage - 1)}
                                disabled={currentPage === 1}
                                className="px-3 py-1 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                Previous
                            </button>
                            <div className="flex gap-1">
                                {[...Array(totalPages)].map((_, i) => (
                                    <button
                                        key={i + 1}
                                        onClick={() => goToPage(i + 1)}
                                        className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${currentPage === i + 1
                                            ? "bg-green-600 text-white"
                                            : "border border-gray-300 text-gray-700 hover:bg-gray-100"
                                            }`}
                                    >
                                        {i + 1}
                                    </button>
                                ))}
                            </div>
                            <button
                                onClick={() => goToPage(currentPage + 1)}
                                disabled={currentPage === totalPages}
                                className="px-3 py-1 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default EvaluationTable;
