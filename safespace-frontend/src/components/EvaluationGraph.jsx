import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { API_BASE } from "../UserContext.jsx";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

function EvaluationGraph() {
    // Fetch all evaluations
    const { data: evaluationsData, isLoading, error } = useQuery({
        queryKey: ["allEvaluationsStats"],
        queryFn: async () => {
            const res = await axios.get(`${API_BASE}/evaluation/get-all-evaluations/`, {
                withCredentials: true,
            });
            return res.data;
        },
        refetchInterval: 3000,
        staleTime: 2000,
    });

    const evaluations = evaluationsData?.data || [];

    // Calculate feeling tallies
    const feelingTallies = {
        HE: 0,
        RE: 0,
        IN: 0,
        IL: 0,
    };

    evaluations.forEach((evaluation) => {
        if (feelingTallies.hasOwnProperty(evaluation.eval_feeling)) {
            feelingTallies[evaluation.eval_feeling]++;
        }
    });

    // Prepare data for charts
    const chartData = [
        { name: "Healthy", value: feelingTallies.HE, emoji: "😊", color: "#10b981" },
        { name: "Reacting", value: feelingTallies.RE, emoji: "🙂", color: "#f59e0b" },
        { name: "Injured", value: feelingTallies.IN, emoji: "😐", color: "#f97316" },
        { name: "Ill", value: feelingTallies.IL, emoji: "😢", color: "#ef4444" },
    ];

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
                <span className="ml-3 text-gray-600 text-lg">Loading statistics...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-white rounded-2xl shadow-lg p-8 text-center">
                <p className="text-red-600 text-lg">Failed to load statistics</p>
            </div>
        );
    }

    const totalEvaluations = evaluations.length;

    return (
        <div className="space-y-8">
            {/* Chart and Cards Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Bar Chart - Takes 2 columns */}
                <div className="lg:col-span-2 bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
                    <h3 className="text-lg font-bold text-gray-900 mb-6">Feeling Distribution</h3>
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis dataKey="name" stroke="#6b7280" />
                            <YAxis stroke="#6b7280" />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: "#f9fafb",
                                    border: "1px solid #e5e7eb",
                                    borderRadius: "8px",
                                }}
                            />
                            <Bar dataKey="value" fill="#10b981" radius={[8, 8, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>

                {/* Individual Feeling Cards - Takes 1 column */}
                <div className="space-y-4">
                    {chartData.map((item) => (
                        <div
                            key={item.name}
                            className="bg-white rounded-2xl shadow-lg border border-gray-100 p-4"
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex-1">
                                    <p className="text-gray-600 text-xs font-medium mb-1">{item.name}</p>
                                    <p className="text-2xl font-bold text-gray-900">{item.value}</p>
                                    <p className="text-xs text-gray-500 mt-1">
                                        {totalEvaluations > 0
                                            ? `${((item.value / totalEvaluations) * 100).toFixed(1)}%`
                                            : "0%"}
                                    </p>
                                </div>
                                <div className="text-3xl ml-2">{item.emoji}</div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default EvaluationGraph;
