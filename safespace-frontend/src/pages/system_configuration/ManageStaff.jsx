import { useEffect, useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { API_BASE, getCookie } from "../../UserContext.jsx";
import AddStaffModal from "../../components/AddStaffModal.jsx";
import DeleteStaffModal from "../../components/DeleteStaffModal.jsx";
import searchImg from "../../assets/search.png";

function ManageStaffRows({
  search,
  setNotification,
  onRequestDeactivate,
  deactivatingEmail,
  deactivateLoading,
}) {
  const fetchAdmins = async () => {
    const res = await axios.get(
      `${API_BASE}/system_configuration/display_all_admin_accounts/`,
      {
        withCredentials: true,
      }
    );
    return res.data.admins || [];
  };

  const { data: admins = [], isLoading } = useQuery({
    queryKey: ["staff_accounts"],
    queryFn: fetchAdmins,
    staleTime: 1000 * 60,
    refetchOnWindowFocus: false,
  });

  const filteredAdmins = useMemo(() => {
    const q = (search || "").trim().toLowerCase();
    if (!admins || admins.length === 0) return [];
    if (!q) return admins;
    return admins.filter((a) => {
      const name = [a.fname, a.mname, a.lname]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const email = (a.user__email || "").toLowerCase();
      const phone = (a.phone || "").toLowerCase();
      return name.includes(q) || email.includes(q) || phone.includes(q);
    });
  }, [admins, search]);

  if (isLoading) {
    return (
      <tr>
        <td colSpan={6} className="px-6 py-8 text-center text-sm text-gray-500">
          Loading...
        </td>
      </tr>
    );
  }

  if (!admins || admins.length === 0) {
    return (
      <tr>
        <td colSpan={6} className="px-6 py-8 text-center text-sm text-gray-500">
          No staff added yet.
        </td>
      </tr>
    );
  }

  if (search && filteredAdmins.length === 0) {
    return (
      <tr>
        <td colSpan={6} className="px-6 py-8 text-center text-sm text-gray-500">
          No results found for "{search}".
        </td>
      </tr>
    );
  }
  const toRender = search ? filteredAdmins : admins;
  return (
    <>
      {toRender.map((a, idx) => (
        <tr key={idx}>
          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm font-medium text-gray-900 max-w-xs md:max-w-none break-words">
            {[a.fname, a.mname, a.lname].filter(Boolean).join(" ") || "-"}
          </td>
          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 max-w-xs md:max-w-none break-words">
            {a.user__email || "-"}
          </td>
          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 max-w-xs md:max-w-none break-words">
            {a.dob || "-"}
          </td>
          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 max-w-[6rem] md:max-w-none break-words">
            {a.sex || "-"}
          </td>
          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 max-w-xs md:max-w-none break-words">
            {a.phone || "-"}
          </td>
          <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-700">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onRequestDeactivate?.(a)}
                disabled={
                  deactivateLoading && deactivatingEmail === a.user__email
                }
                className="px-3 py-1 rounded-md bg-red-600 text-white text-sm hover:bg-red-700 disabled:opacity-60"
              >
                {deactivateLoading && deactivatingEmail === a.user__email
                  ? "Deactivating..."
                  : "Deactivate"}
              </button>
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}

function ManageStaff() {
  const [open, setOpen] = useState(false);
  const [deactivatedOpen, setDeactivatedOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmPayload, setConfirmPayload] = useState(null);
  const [deactivatingEmail, setDeactivatingEmail] = useState(null);
  const [rawSearch, setRawSearch] = useState("");
  const [search, setSearch] = useState("");
  const [notification, setNotification] = useState(null);

  const queryClient = useQueryClient();

  const deactivateMutation = useMutation({
    mutationFn: async (email) => {
      const res = await axios.post(
        `${API_BASE}/system_configuration/deactivate_admin_account/`,
        { email },
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res.data;
    },
    onSuccess: (data, variables) => {
      setNotification?.({
        type: "success",
        message: data.message || "User deactivated successfully",
      });
      queryClient.invalidateQueries(["staff_accounts"]);
    },
    onError: (err) => {
      console.error(err);
      setNotification?.({
        type: "error",
        message: "Failed to deactivate user",
      });
    },
    onSettled: () => {
      setDeactivatingEmail(null);
    },
  });

  useEffect(() => {
    const t = setTimeout(() => setSearch(rawSearch), 250);
    return () => clearTimeout(t);
  }, [rawSearch]);

  useEffect(() => {
    document.title = "Manage Staff | SafeSpace";
  }, []);

  // auto-dismiss popup notification after 4 seconds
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
              Manage Staff
            </h1>
            <p className="text-sm text-gray-600 max-w-2xl">
              View, add, and manage staff accounts, roles, and personal
              information.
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
                  placeholder="Search by name, email, or phone"
                  className="w-full md:w-80 h-12 bg-white border-2 border-green-200 rounded-xl pl-10 pr-4 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 transition"
                />
              </div>
            </div>
          </div>

          <div className="w-full md:w-auto flex flex-col md:flex-row items-center gap-3">
            <div className="w-full md:w-auto">
              <button
                type="button"
                onClick={() => setDeactivatedOpen(true)}
                className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-2 px-4 rounded-xl shadow-lg transition-all duration-200"
              >
                <span>All Deactivated Staff</span>
              </button>
            </div>

            <div className="w-full md:w-auto">
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-2 px-4 rounded-xl shadow-lg transition-all duration-200"
              >
                Add Staff
              </button>
            </div>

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
                  placeholder="Search by name, email, or phone"
                  className="w-full h-12 bg-white border-2 border-green-200 rounded-xl pl-10 pr-4 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 transition"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Popup notification (top-center) */}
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
                Date of Birth
              </th>
              <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Sex
              </th>
              <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Phone Number
              </th>
              <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-100">
            <ManageStaffRows
              search={search}
              setNotification={setNotification}
              onRequestDeactivate={(payload) => {
                setConfirmPayload(payload);
                setConfirmOpen(true);
              }}
              deactivatingEmail={deactivatingEmail}
              deactivateLoading={!!deactivatingEmail}
            />
          </tbody>
        </table>
      </div>

      {/* Deactivation confirmation modal (rendered outside table) */}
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
                [confirmPayload.fname, confirmPayload.lname]
                  .filter(Boolean)
                  .join(" ")) ||
                "this user"}
              ? This will set their account to inactive.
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
                  setDeactivatingEmail(confirmPayload.user__email);
                  deactivateMutation.mutate(confirmPayload.user__email);
                  setConfirmOpen(false);
                }}
                disabled={deactivateMutation.isLoading || !!deactivatingEmail}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm hover:bg-red-700 disabled:opacity-60"
              >
                {deactivateMutation.isLoading &&
                deactivatingEmail === confirmPayload?.user__email
                  ? "Deactivating..."
                  : "Deactivate"}
              </button>
            </div>
          </div>
        </div>
      )}
      <AddStaffModal
        isOpen={open}
        onClose={() => setOpen(false)}
        onSuccess={() => {
          setOpen(false);
        }}
      />
      <DeleteStaffModal
        isOpen={deactivatedOpen}
        onClose={() => setDeactivatedOpen(false)}
      />
    </div>
  );
}

export default ManageStaff;
