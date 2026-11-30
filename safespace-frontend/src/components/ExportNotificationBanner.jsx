import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { API_BASE } from "../UserContext.jsx";

function ExportNotificationBanner() {
    const { data: exportStatus, isLoading: loading } = useQuery({
        queryKey: ["exportStatus"],
        queryFn: async () => {
            const res = await axios.get(
                `${API_BASE}/evaluation/check-export-availability/`,
                { withCredentials: true }
            );
            return res.data.success ? res.data : null;
        },
        staleTime: 2000, // Always refetch to get latest status
        refetchOnMount: true,
    });

    if (loading) {
        return (
            <div className="mb-6 bg-gray-50 border border-gray-200 rounded-lg shadow-sm p-4">
                <div className="flex items-center gap-3">
                    <svg className="animate-spin h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span className="text-sm text-gray-600">Loading export status...</span>
                </div>
            </div>
        );
    }

    if (!exportStatus) return null;

    // Determine status message and styling
    let statusConfig = {
        icon: null,
        bgColor: "bg-gray-50",
        borderColor: "border-gray-300",
        iconColor: "text-gray-600",
        title: "Export Status",
        message: "Unable to determine export status"
    };

    if (exportStatus.available && !exportStatus.last_export) {
        // Export is available but no export has been done yet
        statusConfig = {
            icon: (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            ),
            bgColor: "bg-green-100",
            borderColor: "border-green-300",
            iconColor: "text-green-600",
            title: "Export Ready",
            message: "You can export evaluations now. No exports have been made this week yet."
        };
    } else if (exportStatus.available && exportStatus.last_export) {
        // Export is available (last export didn't truncate data)
        const lastExportDate = new Date(exportStatus.last_export.export_timestamp).toLocaleDateString();
        const lastExportTime = new Date(exportStatus.last_export.export_timestamp).toLocaleTimeString();

        statusConfig = {
            icon: (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            ),
            bgColor: "bg-green-60",
            borderColor: "border-green-300",
            iconColor: "text-green-600",
            title: "Export Ready",
            message: `Last export: ${lastExportDate} at ${lastExportTime} by ${exportStatus.last_export.exported_by_name}. Data was not truncated - you can export again.`
        };
    } else if (exportStatus.blocked_reason === "truncated") {
        // Export blocked because data was truncated this week
        const lastExportDate = new Date(exportStatus.last_export.export_timestamp).toLocaleDateString();
        const lastExportTime = new Date(exportStatus.last_export.export_timestamp).toLocaleTimeString();

        statusConfig = {
            icon: (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            ),
            bgColor: "bg-yellow-50",
            borderColor: "border-yellow-300",
            iconColor: "text-yellow-600",
            title: "Data Exported and Truncated",
            message: `Last export: ${lastExportDate} at ${lastExportTime} by ${exportStatus.last_export.exported_by_name}. Data was truncated - next export available next week.`
        };
    }

    return (
        <div className={`mb-6 ${statusConfig.bgColor} border ${statusConfig.borderColor} rounded-lg shadow-sm`}>
            <div className="p-4 flex items-start gap-3">
                {/* Icon */}
                <div className="flex-shrink-0">
                    <svg
                        className={`w-6 h-6 ${statusConfig.iconColor}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        {statusConfig.icon}
                    </svg>
                </div>

                {/* Content */}
                <div className="flex-1">
                    <h3 className="text-sm font-semibold text-gray-900 mb-1">
                        {statusConfig.title}
                    </h3>
                    <p className="text-xs text-gray-700">
                        {statusConfig.message}
                    </p>
                </div>
            </div>
        </div>
    );
}

export default ExportNotificationBanner;
