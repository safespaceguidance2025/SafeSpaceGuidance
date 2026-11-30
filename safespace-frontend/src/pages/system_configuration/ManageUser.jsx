import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { API_BASE, getCookie } from "../../UserContext.jsx";
import DeleteUserModal from "../../components/DeleteUserModal.jsx";

function ManageUserRows({ users, onRequestDeactivate }) {
  if (!users || users.length === 0) {
    return (
      <tr>
        <td colSpan={6} className="px-6 py-8 text-center text-sm text-gray-500">
          No expired access users.
        </td>
      </tr>
    );
  }

  return (
    <>
      {users.map((u, idx) => (
        <tr key={u.user__id || u.id || idx}>
          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm font-medium text-gray-900 max-w-xs md:max-w-none break-words">
            {[u.fname, u.mname, u.lname].filter(Boolean).join(" ") ||
              u.name ||
              "-"}
          </td>
          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 max-w-xs md:max-w-none break-words">
            {u.user__email || u.email || "-"}
          </td>
          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 max-w-[6rem] md:max-w-none break-words">
            {u.admission_year ?? "-"}
          </td>
          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 max-w-xs md:max-w-none break-words">
            {u.access_years_remaining ?? u.access_year ?? "-"}
          </td>
          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 max-w-xs md:max-w-none break-words">
            {u.message || "Expired access"}
          </td>
          <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-700">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onRequestDeactivate?.(u)}
                className="px-3 py-1 rounded-md bg-red-600 text-white text-sm hover:bg-red-700"
              >
                Deactivate
              </button>
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}

function ManageUser() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmPayload, setConfirmPayload] = useState(null);
  const [confirmAllOpen, setConfirmAllOpen] = useState(false);
  const [notification, setNotification] = useState(null);
  const [showDeletedModal, setShowDeletedModal] = useState(false);

  const queryClient = useQueryClient();

  const fetchExpired = async () => {
    const res = await axios.get(`${API_BASE}/accounts/list_expired_access/`, {
      withCredentials: true,
    });
    return res.data.expired_users || [];
  };

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["expired_access"],
    queryFn: fetchExpired,
    staleTime: 1000 * 60,
    refetchOnWindowFocus: false,
  });

  const deactivateMutation = useMutation({
    mutationFn: async (payload) => {
      // send email
      const body = { email: payload.email };
      const res = await axios.post(
        `${API_BASE}/accounts/deactivate_expired_user/`,
        body,
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res.data;
    },
    onSuccess: (data) => {
      setNotification({
        type: "success",
        message: data.message || "User deactivated",
      });
      queryClient.invalidateQueries(["expired_access"]);
      setConfirmOpen(false);
    },
    onError: (err) => {
      console.error(err);
      setNotification({ type: "error", message: "Failed to deactivate user" });
      setConfirmOpen(false);
    },
  });

  const deactivateAllMutation = useMutation({
    mutationFn: async () => {
      const res = await axios.post(
        `${API_BASE}/accounts/deactivate_all_expired_users/`,
        {},
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res.data;
    },
    onSuccess: (data) => {
      setNotification({
        type: "success",
        message: data.message || "All expired users deactivated",
      });
      queryClient.invalidateQueries(["expired_access"]);
      setConfirmAllOpen(false);
    },
    onError: (err) => {
      console.error(err);
      setNotification({
        type: "error",
        message: "Failed to deactivate all users",
      });
      setConfirmAllOpen(false);
    },
  });

  useEffect(() => {
    document.title = "Manage Expired Access | SafeSpace";
  }, []);

  // auto-dismiss notification
  useEffect(() => {
    if (!notification) return;
    const t = setTimeout(() => setNotification(null), 4000);
    return () => clearTimeout(t);
  }, [notification]);

  return (
    <div className="font-poppins text-black pt-6">
      <div className="mb-4">
        <div className="flex flex-col items-center md:flex-row md:items-center md:justify-between gap-3">
          <div className="text-center md:text-left flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
              Expired Access Users
            </h1>
            <p className="text-sm text-gray-600 max-w-2xl">
              View users whose access has expired and optionally deactivate
              their accounts.
            </p>
          </div>

          <div className="w-full md:w-auto flex flex-col md:flex-row items-center gap-3">
            <div className="w-full md:w-auto">
              <button
                type="button"
                onClick={() => setShowDeletedModal(true)}
                className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-2 px-4 rounded-xl shadow-lg transition-all duration-200"
              >
                Deactivated Users
              </button>
            </div>

            <div className="w-full md:w-auto">
              <button
                type="button"
                onClick={() => setConfirmAllOpen(true)}
                className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-2 px-4 rounded-xl shadow-lg transition-all duration-200"
              >
                Deactivate All Expired Users
              </button>
            </div>
          </div>
        </div>
      </div>

      {notification && (
        <div className="fixed inset-x-0 top-6 z-50 flex items-start justify-center pointer-events-none">
          <div className="relative pointer-events-auto w-full max-w-4xl px-4">
            <div
              className={
                `rounded-lg p-3 shadow-lg flex items-center gap-4` +
                (notification.type === "success"
                  ? " bg-emerald-500 text-white"
                  : " bg-white")
              }
            >
              {notification.type === "success" ? (
                <div className="flex items-center justify-center h-9 w-9 rounded-full bg-white/20 ring-1 ring-white">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 12l2 2 4-4"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
              ) : (
                <div className="flex items-center justify-center h-9 w-9 rounded-full bg-red-50">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5 text-red-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M10 14l2-2m0 0l2-2"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
              )}

              <div className="flex-1">
                <div
                  className={`text-sm font-medium ${
                    notification.type === "success"
                      ? "text-white"
                      : "text-red-800"
                  }`}
                >
                  {notification.message}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setNotification(null)}
                  className={`text-sm font-medium ${
                    notification.type === "success"
                      ? "text-white/90"
                      : "text-gray-600"
                  } hover:underline`}
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="overflow-x-auto bg-white rounded-lg shadow-sm p-4 sm:p-0">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Name
              </th>
              <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Email
              </th>
              <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Admission Year
              </th>
              <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Access Years Remaining
              </th>
              <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-100">
            {isLoading ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-6 py-8 text-center text-sm text-gray-500"
                >
                  Loading...
                </td>
              </tr>
            ) : (
              <ManageUserRows
                users={users}
                onRequestDeactivate={(u) => {
                  setConfirmPayload(u);
                  setConfirmOpen(true);
                }}
              />
            )}
          </tbody>
        </table>
      </div>

      {/* Single deactivate confirmation modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black opacity-40"
            onClick={() => setConfirmOpen(false)}
          />

          <div className="relative bg-white rounded-lg shadow-lg w-11/12 max-w-md p-6">
            <h3 className="text-lg font-semibold mb-2">Confirm Deactivation</h3>
            <p className="text-sm text-gray-600 mb-4">
              Are you sure you want to deactivate{" "}
              {(confirmPayload &&
                ([confirmPayload.fname, confirmPayload.lname]
                  .filter(Boolean)
                  .join(" ") ||
                  confirmPayload.name)) ||
                "this user"}
              ?
            </p>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-sm hover:bg-gray-200"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!confirmPayload) return;
                  deactivateMutation.mutate(confirmPayload);
                }}
                disabled={deactivateMutation.isLoading}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm hover:bg-red-700 disabled:opacity-60"
              >
                {deactivateMutation.isLoading
                  ? "Deactivating..."
                  : "Deactivate"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deactivate all confirmation modal */}
      {confirmAllOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black opacity-40"
            onClick={() => setConfirmAllOpen(false)}
          />

          <div className="relative bg-white rounded-lg shadow-lg w-11/12 max-w-md p-6">
            <h3 className="text-lg font-semibold mb-2">
              Confirm Deactivate All
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Are you sure you want to deactivate all expired access users? This
              action cannot be undone.
            </p>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmAllOpen(false)}
                className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-sm hover:bg-gray-200"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => deactivateAllMutation.mutate()}
                disabled={deactivateAllMutation.isLoading}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm hover:bg-red-700 disabled:opacity-60"
              >
                {deactivateAllMutation.isLoading
                  ? "Processing..."
                  : "Deactivate All"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DeleteUserModal for listing all deactivated users */}
      <DeleteUserModal
        isOpen={showDeletedModal}
        onClose={() => setShowDeletedModal(false)}
      />
    </div>
  );
}

export default ManageUser;
