import { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE } from "../UserContext.jsx";

function ExportButton({ onExportSuccess }) {
    const [loading, setLoading] = useState(false);
    const [checkingAvailability, setCheckingAvailability] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [showModal, setShowModal] = useState(false);
    const [selectedFormat, setSelectedFormat] = useState("csv");
    const [truncateAfter, setTruncateAfter] = useState(true);
    const [notes, setNotes] = useState("");
    const [exportAvailable, setExportAvailable] = useState(true);
    const [lastExport, setLastExport] = useState(null);

    useEffect(() => {
        checkExportAvailability();
    }, []);

    const checkExportAvailability = async () => {
        try {
            const res = await axios.get(
                `${API_BASE}/evaluation/check-export-availability/`,
                { withCredentials: true }
            );

            if (res.data.success) {
                // Simplified logic: Export blocked only if data was truncated this week
                // Backend now handles this check, so we just use the response
                setExportAvailable(res.data.available);

                if (res.data.last_export) {
                    setLastExport(res.data.last_export);
                }
            }
        } catch (err) {
            console.error("Failed to check export availability:", err);
        } finally {
            setCheckingAvailability(false);
        }
    };

    const handleExport = async () => {
        setError("");
        setSuccess("");
        setLoading(true);

        try {
            const res = await axios.post(
                `${API_BASE}/evaluation/export-evaluations/`,
                {
                    export_format: selectedFormat,
                    truncate_after: truncateAfter,
                    notes: notes,
                },
                { withCredentials: true }
            );

            if (res.data.success) {
                // Download file based on format
                const fileContent = res.data.file_content;
                const exportFormat = res.data.export_format;
                let blob;

                if (exportFormat === 'csv') {
                    // CSV - plain text content
                    blob = new Blob([fileContent], { type: "text/csv;charset=utf-8;" });
                } else if (exportFormat === 'xlsx') {
                    // Excel - base64 encoded, need to decode
                    const binaryString = atob(fileContent);
                    const bytes = new Uint8Array(binaryString.length);
                    for (let i = 0; i < binaryString.length; i++) {
                        bytes[i] = binaryString.charCodeAt(i);
                    }
                    blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
                } else if (exportFormat === 'pdf') {
                    // PDF - base64 encoded, need to decode
                    const binaryString = atob(fileContent);
                    const bytes = new Uint8Array(binaryString.length);
                    for (let i = 0; i < binaryString.length; i++) {
                        bytes[i] = binaryString.charCodeAt(i);
                    }
                    blob = new Blob([bytes], { type: "application/pdf" });
                }

                // Create download link
                const link = document.createElement("a");
                const url = URL.createObjectURL(blob);
                link.setAttribute("href", url);
                link.setAttribute("download", res.data.filename);
                link.style.visibility = "hidden";
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);

                setSuccess(res.data.message);
                setShowModal(false);
                setNotes("");
                setExportAvailable(false);
                setLastExport(res.data.export_log);

                // Callback to parent component
                if (onExportSuccess) {
                    onExportSuccess();
                }

                // Clear success message after 5 seconds
                setTimeout(() => setSuccess(""), 5000);
            } else {
                const errorMessage =
                    res.data.errors?.export?.[0] ||
                    res.data.errors?.evaluations?.[0] ||
                    "Export failed";
                setError(errorMessage);
                setLoading(false);

                // Close modal and go back if there's no data
                if (errorMessage.includes("No evaluations to export")) {
                    setTimeout(() => {
                        setShowModal(false);
                    }, 2000);
                }
            }
        } catch (err) {
            console.error("Export error:", err);
            const errorMessage =
                err.response?.data?.errors?.export?.[0] ||
                err.response?.data?.errors?.non_field_errors?.[0] ||
                err.response?.data?.errors?.permission?.[0] ||
                "Failed to export evaluations";

            setError(errorMessage);
            setLoading(false);

            // Close modal and go back if there's no data
            if (errorMessage.includes("No evaluations to export")) {
                setTimeout(() => {
                    setShowModal(false);
                }, 2000);
            }
        }
    };

    if (checkingAvailability) {
        return (
            <button
                disabled
                className="px-6 py-3 bg-gray-400 text-white rounded-lg cursor-not-allowed font-semibold shadow-md flex items-center gap-2"
            >
                <svg
                    className="animate-spin h-5 w-5"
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
                Checking...
            </button>
        );
    }

    // Helper to get tooltip message
    const getTooltipMessage = () => {
        if (exportAvailable) return "Export evaluation data";

        if (lastExport && lastExport.is_data_truncated) {
            return "Data was truncated this week - export available next week";
        }

        return "Export not available";
    };

    return (
        <>
            {/* Export Button */}
            <button
                onClick={() => setShowModal(true)}
                disabled={!exportAvailable}
                title={getTooltipMessage()}
                className={`px-6 py-3 rounded-lg transition-colors font-semibold shadow-md flex items-center gap-2 ${exportAvailable
                    ? "bg-green-600 text-white hover:bg-green-700"
                    : "bg-gray-400 text-gray-200 cursor-not-allowed"
                    }`}
            >
                <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                    />
                </svg>
                Export Data
            </button>

            {/* Modal */}
            {showModal && (
                // <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50">
                <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4">
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">Export Evaluations</h2>

                        {/* Error Message Inside Modal */}
                        {error && (
                            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                                <div className="flex gap-3">
                                    <svg className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                    </svg>
                                    <div>
                                        <p className="text-sm font-semibold text-red-800">
                                            {error.includes("No evaluations") ? "No Data Available" : "Export Error"}
                                        </p>
                                        <p className="text-xs text-red-700 mt-1">{error}</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="space-y-4 mb-6">
                            {/* Format Selection */}
                            <div>
                                <label className="block text-sm font-semibold text-gray-800 mb-2">
                                    Export Format
                                </label>
                                <select
                                    value={selectedFormat}
                                    onChange={(e) => setSelectedFormat(e.target.value)}
                                    disabled={error && error.includes("No evaluations")}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <option value="csv">CSV (Excel Compatible)</option>
                                    <option value="xlsx">Excel (.xlsx)</option>
                                    <option value="pdf">PDF</option>
                                </select>
                            </div>

                            {/* Truncate Option */}
                            <div className="flex items-center gap-3">
                                <input
                                    type="checkbox"
                                    id="truncate"
                                    checked={truncateAfter}
                                    onChange={(e) => setTruncateAfter(e.target.checked)}
                                    disabled={error && error.includes("No evaluations")}
                                    className="w-4 h-4 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                />
                                <label htmlFor="truncate" className="text-sm text-gray-700 cursor-pointer">
                                    Truncate data after export
                                </label>
                            </div>

                            {truncateAfter && (
                                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-xs text-yellow-800">
                                    <strong>Warning:</strong> This will permanently delete all evaluation records after export.
                                </div>
                            )}

                            {/* Notes */}
                            <div>
                                <label className="block text-sm font-semibold text-gray-800 mb-2">
                                    Notes (Optional)
                                </label>
                                <textarea
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="Add any notes about this export..."
                                    maxLength={200}
                                    disabled={error && error.includes("No evaluations")}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none disabled:opacity-50 disabled:cursor-not-allowed"
                                    rows="3"
                                />
                                <p className="text-xs text-gray-500 mt-1">{notes.length}/200</p>
                            </div>
                        </div>

                        {/* Buttons */}
                        <div className="flex gap-3">
                            <button
                                onClick={() => {
                                    setShowModal(false);
                                    setError("");
                                    setFormat("csv");
                                    setTruncate(false);
                                    setNotes("");
                                }}
                                disabled={loading}
                                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-semibold disabled:opacity-50"
                            >
                                Close
                            </button>
                            <button
                                onClick={handleExport}
                                disabled={loading || !!error}
                                className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-semibold disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {loading ? (
                                    <>
                                        <svg
                                            className="animate-spin h-4 w-4"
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
                                        Exporting...
                                    </>
                                ) : (
                                    "Export"
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

export default ExportButton;
