import { useEffect, useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { API_BASE } from "../UserContext.jsx";
import searchImg from "../assets/search.png";

function ExportLogViewer() {
    const [currentPage, setCurrentPage] = useState(1);
    const [rawSearch, setRawSearch] = useState("");
    const [search, setSearch] = useState("");
    const [filterFormat, setFilterFormat] = useState("all");
    const [filterStatus, setFilterStatus] = useState("all");
    const itemsPerPage = 10;

    const {
        data: logsData,
        isLoading,
        error,
    } = useQuery({
        queryKey: ["exportLogs"],
        queryFn: async () => {
            const res = await axios.get(
                `${API_BASE}/evaluation/get-export-logs/`,
                { withCredentials: true }
            );
            return res.data;
        },
        refetchInterval: 3000,
        staleTime: 2000,
    });

    const logs = logsData?.data || [];

    // Debounced search
    useEffect(() => {
        const t = setTimeout(() => setSearch(rawSearch), 250);
        return () => clearTimeout(t);
    }, [rawSearch]);

    // Filter and search logs
    const filteredLogs = useMemo(() => {
        const q = (search || "").trim().toLowerCase();
        let result = logs;

        // Filter by format
        if (filterFormat !== "all") {
            result = result.filter(log => log.export_format === filterFormat);
        }

        // Filter by status
        if (filterStatus !== "all") {
            result = result.filter(log => {
                if (filterStatus === "truncated") return log.is_data_truncated;
                if (filterStatus === "kept") return !log.is_data_truncated;
                return true;
            });
        }

        // Search by exported by name or notes
        if (q) {
            result = result.filter(log => {
                const exportedBy = (log.exported_by_name || "").toLowerCase();
                const notes = (log.notes || "").toLowerCase();
                const format = (log.export_format || "").toLowerCase();
                return exportedBy.includes(q) || notes.includes(q) || format.includes(q);
            });
        }

        return result;
    }, [logs, search, filterFormat, filterStatus]);

    // Pagination
    const totalPages = Math.ceil(filteredLogs.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const currentLogs = filteredLogs.slice(startIndex, endIndex);

    // Reset to page 1 when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [search, filterFormat, filterStatus]);

    const goToPage = (page) => {
        setCurrentPage(Math.max(1, Math.min(page, totalPages)));
    };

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

    const getFormatIcon = (format) => {
        const icons = {
            xlsx: "📊",
            pdf: "📄",
            csv: "📋",
        };
        return icons[format] || "📦";
    };

    if (isLoading) {
        return (
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">Export History</h2>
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
                <h2 className="text-2xl font-bold text-gray-900 mb-6">Export History</h2>
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
                    <p className="text-red-600 font-semibold">Failed to load export history</p>
                </div>
            </div>
        );
    }

    return (
        <div className="font-poppins text-black pt-6">
            {/* Header with Search and Filters */}
            <div className="mb-4">
                <div className="flex flex-col items-center md:flex-row md:items-center md:justify-between gap-3">
                    <div className="text-center md:text-left md:w-2/3">
                        <h1 className="text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                            Export History
                        </h1>
                        <p className="text-sm text-gray-600 max-w-2xl">
                            View all export logs, filter by format and status, and search by admin or notes.
                        </p>

                        <div className="hidden md:block mt-4">
                            <div className="relative">
                                <img
                                    src={searchImg}
                                    alt="Search"
                                    className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 opacity-60"
                                />
                                <input
                                    type="search"
                                    value={rawSearch}
                                    onChange={(e) => setRawSearch(e.target.value)}
                                    placeholder="Search by admin name, format, or notes"
                                    className="w-full md:w-96 h-12 bg-white border-2 border-green-200 rounded-xl pl-10 pr-4 text-sm text-gray-900 placeholder-gray-600  focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 transition"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Filters */}
                    <div className="w-full md:w-auto flex flex-col md:flex-row items-center gap-3">
                        <select
                            value={filterFormat}
                            onChange={(e) => setFilterFormat(e.target.value)}
                            className="w-full md:w-auto px-4 py-2 bg-white border-2 border-green-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 transition"
                        >
                            <option value="all">All Formats</option>
                            <option value="csv">CSV</option>
                            <option value="xlsx">Excel</option>
                            <option value="pdf">PDF</option>
                        </select>

                        <select
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            className="w-full md:w-auto px-4 py-2 bg-white border-2 border-green-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 transition"
                        >
                            <option value="all">All Status</option>
                            <option value="truncated">Truncated</option>
                            <option value="kept">Kept</option>
                        </select>
                    </div>

                    {/* Mobile search bar */}
                    <div className="w-full md:hidden mt-3">
                        <div className="relative">
                            <img
                                src={searchImg}
                                alt="Search"
                                className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 opacity-60"
                            />
                            <input
                                type="search"
                                value={rawSearch}
                                onChange={(e) => setRawSearch(e.target.value)}
                                placeholder="Search by admin name, format, or notes"
                                className="w-full h-12 bg-white border-2 border-green-200 rounded-xl pl-10 pr-4 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 transition"
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto bg-white rounded-lg shadow-sm">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Format
                            </th>
                            <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Date & Time
                            </th>
                            <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Records Exported
                            </th>
                            <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Records Truncated
                            </th>
                            <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Exported By
                            </th>
                            <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Status
                            </th>
                            <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Notes
                            </th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                        {isLoading && (
                            <tr>
                                <td colSpan={7} className="px-6 py-8 text-center text-sm text-gray-500">
                                    Loading...
                                </td>
                            </tr>
                        )}
                        {error && (
                            <tr>
                                <td colSpan={7} className="px-6 py-8 text-center">
                                    <p className="text-red-600 font-semibold">Failed to load export history</p>
                                </td>
                            </tr>
                        )}
                        {!isLoading && !error && logs.length === 0 && (
                            <tr>
                                <td colSpan={7} className="px-6 py-8 text-center text-sm text-gray-500">
                                    No exports yet. Exports will appear here once completed.
                                </td>
                            </tr>
                        )}
                        {!isLoading && !error && logs.length > 0 && filteredLogs.length === 0 && (
                            <tr>
                                <td colSpan={7} className="px-6 py-8 text-center text-sm text-gray-500">
                                    No results found for your search or filters.
                                </td>
                            </tr>
                        )}
                        {!isLoading && !error && currentLogs.map((log) => (
                            <tr key={log.export_id} className="hover:bg-gray-50 transition-colors">
                                <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                    {log.export_format.toUpperCase()}
                                </td>
                                <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                    {formatDate(log.export_timestamp)}
                                </td>
                                <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                    {log.export_record_count}
                                </td>
                                <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                    {log.is_data_truncated ? log.truncated_record_count : "-"}
                                </td>
                                <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                    {log.exported_by_name}
                                </td>
                                <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm">
                                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${log.is_data_truncated
                                        ? "bg-red-100 text-red-800"
                                        : "bg-green-100 text-green-800"
                                        }`}>
                                        {log.is_data_truncated ? "Truncated" : "Kept"}
                                    </span>
                                </td>
                                <td className="px-4 sm:px-6 py-4 text-sm text-gray-700 max-w-xs truncate">
                                    {log.notes || "-"}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="mt-4 bg-gray-50 px-6 py-5 border border-gray-200 rounded-xl">

                    <div className="flex items-center justify-between">
                        <div className="text-sm text-gray-600">
                            Showing {startIndex + 1} to {Math.min(endIndex, filteredLogs.length)} of{" "}
                            {filteredLogs.length}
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

export default ExportLogViewer;
