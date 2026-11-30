import { useEffect, useContext } from "react";
import { Navigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { UserContext } from "../../UserContext.jsx";
import EvaluationTable from "../../components/EvaluationTable.jsx";
import EvaluationGraph from "../../components/EvaluationGraph.jsx";
import ExportButton from "../../components/ExportButton.jsx";
import ExportLogViewer from "../../components/ExportLogViewer.jsx";
import ExportNotificationBanner from "../../components/ExportNotificationBanner.jsx";
import AtRiskStudents from "../../components/AtRiskStudents.jsx";

function EvaluationAdmin() {
  const { user } = useContext(UserContext);
  const queryClient = useQueryClient();

  useEffect(() => {
    document.title = "All Evaluations | SafeSpace";
  }, []);

  if (!user) return <Navigate to="/" replace />;

  // Check if user is admin (you may need to adjust this based on your auth structure)
  if (!user.is_superuser) {
    return <Navigate to="/" replace />;
  }

  const handleExportSuccess = () => {
    // Refetch data after successful export
    queryClient.invalidateQueries(["allEvaluations"]);
    queryClient.invalidateQueries(["allEvaluationsStats"]);
    queryClient.invalidateQueries(["exportStatus"]);
  };

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 font-['Poppins']">
      <div className="max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex-1">
            <h1 className="text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
              All User Evaluations
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              View and monitor all user feeling check-ins.
            </p>
          </div>
          <div className="w-full md:w-auto">
            <ExportButton onExportSuccess={handleExportSuccess} />
          </div>
        </div>

        {/* Export Notification Banner */}
        <ExportNotificationBanner />

        {/* Statistics Graph */}
        <div className="mb-12">
          <EvaluationGraph />
        </div>

        {/* At-Risk Students Alert */}
        <div className="mb-12">
          <AtRiskStudents />
        </div>

        <div className="mb-12">
          {/* Evaluation Table */}
          <EvaluationTable isAdmin={true} />
        </div>

        {/* Export History */}
        <div className="mb-12">
          <ExportLogViewer />
        </div>
      </div>
    </div>
  );
}

export default EvaluationAdmin;
