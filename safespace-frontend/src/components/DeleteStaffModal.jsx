import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { API_BASE, getCookie } from "../UserContext.jsx";
import binImg from "../assets/bin.png";
import deactivateImg from "../assets/deactivate.png";

function DeleteStaffModal({ isOpen, onClose }) {
  const queryClient = useQueryClient();
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const fetchDeactivated = async () => {
    const res = await axios.get(
      `${API_BASE}/system_configuration/display_deactivated_admin_accounts/`,
      { withCredentials: true }
    );
    return res.data.admins || [];
  };

  const { data: admins = [], isLoading } = useQuery({
    queryKey: ["deactivated_staff"],
    queryFn: fetchDeactivated,
    enabled: !!isOpen,
    staleTime: 1000 * 60,
    refetchOnWindowFocus: false,
  });

  const activateMutation = useMutation({
    mutationFn: async (email) => {
      const res = await axios.post(
        `${API_BASE}/system_configuration/activate_admin_account/`,
        { email },
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res.data;
    },
    onSuccess: (data) => {
      setSuccess(data.message || "Staff activated");
      queryClient.invalidateQueries(["deactivated_staff"]);
      queryClient.invalidateQueries(["staff_accounts"]);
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
  });

  const deleteAllMutation = useMutation({
    mutationFn: async () => {
      const res = await axios.delete(
        `${API_BASE}/system_configuration/delete_all_inactive_admin_account/`,
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res.data;
    },
    onSuccess: (data) => {
      setSuccess(data.message || "Deleted inactive accounts");
      queryClient.invalidateQueries(["deactivated_staff"]);
      queryClient.invalidateQueries(["staff_accounts"]);
    },
    onError: (err) => {
      setDeleteConfirmOpen(false);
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
  });

  useEffect(() => {
    if (!isOpen) return;
    // ensure fresh data when opened
    queryClient.invalidateQueries(["deactivated_staff"]);
  }, [isOpen]);

  const handleClose = () => {
    setSuccess("");
    setError("");
    setDeleteConfirmOpen(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      id="delete-staff-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl p-6 sm:p-8 md:p-10 border border-green-100 max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close deactivated accounts modal"
          className="absolute top-4 right-4 p-2 rounded-lg text-gray-600 hover:bg-gray-100"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
        </button>

        <div className="flex flex-col items-center mb-4">
          <div
            className="border-4 border-green-400 rounded-full shadow-lg overflow-hidden bg-white flex items-center justify-center mb-4"
            style={{ width: 88, height: 88 }}
          >
            <img
              src={deactivateImg}
              alt="deactivated"
              className="w-10 h-10 object-contain"
            />
          </div>
          <h2 className="text-center text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
            Deactivated Staffs
          </h2>
          <p className="text-center text-sm text-gray-600 max-w-2xl">
            Review inactive staff accounts. You can reactivate individual
            accounts, or permanently delete all inactive accounts.
          </p>

          {error && (
            <div className="w-full mt-3 flex justify-center">
              <div className="max-w-2xl w-full text-sm text-red-600 bg-red-50 p-3 rounded-lg text-center">
                {error}
              </div>
            </div>
          )}
          {success && (
            <div className="w-full mt-3 flex justify-center">
              <div className="max-w-2xl w-full text-sm text-green-700 bg-green-50 p-3 rounded-lg text-center">
                {success}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between mb-4">
          <div />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-red-600 text-white text-sm hover:bg-red-700"
            >
              <img src={binImg} alt="Delete all" className="w-4 h-4" />
              <span>Delete All</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto bg-white rounded-lg p-2">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                  Name
                </th>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                  Email
                </th>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                  Date of Birth
                </th>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                  Sex
                </th>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                  Phone
                </th>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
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
              ) : admins.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-sm text-gray-500"
                  >
                    No deactivated accounts.
                  </td>
                </tr>
              ) : (
                admins.map((a, i) => (
                  <tr key={i}>
                    <td className="px-4 py-3 text-sm text-gray-700">
                      {[a.fname, a.mname, a.lname].filter(Boolean).join(" ") ||
                        "-"}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700">
                      {a.user__email || "-"}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700">
                      {a.dob || "-"}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700">
                      {a.sex || "-"}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700">
                      {a.phone || "-"}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700">
                      <button
                        type="button"
                        onClick={() => activateMutation.mutate(a.user__email)}
                        disabled={activateMutation.isLoading}
                        className="px-3 py-1 rounded-md bg-emerald-500 text-white text-sm hover:bg-emerald-600 disabled:opacity-60"
                      >
                        {activateMutation.isLoading
                          ? "Activating..."
                          : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {deleteConfirmOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div
              className="absolute inset-0 bg-black opacity-40"
              onClick={() => setDeleteConfirmOpen(false)}
            />
            <div className="relative bg-white rounded-lg shadow-lg w-11/12 max-w-md p-6">
              <h3 className="text-lg font-semibold mb-2">Confirm Delete All</h3>
              <p className="text-sm text-gray-600 mb-4">
                This will permanently delete all inactive staff accounts. This
                action cannot be undone. Are you sure?
              </p>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmOpen(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-sm hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => deleteAllMutation.mutate()}
                  disabled={deleteAllMutation.isLoading}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm hover:bg-red-700 disabled:opacity-60"
                >
                  {deleteAllMutation.isLoading ? "Deleting..." : "Delete All"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default DeleteStaffModal;
