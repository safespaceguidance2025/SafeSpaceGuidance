import axios from "axios";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getCookie, API_BASE } from "../../UserContext.jsx";
import AddAppointmentModal from "../../components/AddAppointmentModal.jsx";
import EditAppointmentModal from "../../components/EditAppointmentModal.jsx";
import appointIcon from "../../assets/appointIcon.png";

function AdminAppointment() {
  useEffect(() => {
    document.title = "Manage Appointment | SafeSpace";
  }, []);

  const queryClient = useQueryClient();
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(null);
  const [showLogSessionModal, setShowLogSessionModal] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [searchDate, setSearchDate] = useState("");
  const [searchSessionType, setSearchSessionType] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");
  const [selectedDateAppointments, setSelectedDateAppointments] =
    useState(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Fetch appointments
  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ["walkin-appointments"],
    queryFn: async () => {
      const res = await axios.get(`${API_BASE}/appointment/walkin/`, {
        headers: { "X-CSRFToken": getCookie("csrftoken") },
        withCredentials: true,
      });
      return res.data;
    },
  });

  // Fetch users for dropdown
  const { data: users = [] } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const res = await axios.get(
        `${API_BASE}/appointment/appointments/get_users/`,
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res.data;
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      await axios.delete(`${API_BASE}/appointment/walkin/${id}/`, {
        headers: { "X-CSRFToken": getCookie("csrftoken") },
        withCredentials: true,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["walkin-appointments"]);
      setSuccessMessage("Appointment deleted successfully");
      setShowDeleteModal(false);
      setTimeout(() => setSuccessMessage(""), 3000);
    },
    onError: () => {
      setError("Failed to delete appointment");
      setTimeout(() => setError(""), 3000);
    },
  });

  // Update status mutation
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, session_log }) => {
      const payload = { status };
      if (session_log !== undefined) {
        payload.session_log = session_log;
      }
      const res = await axios.patch(
        `${API_BASE}/appointment/walkin/${id}/update_status/`,
        payload,
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["walkin-appointments"]);
      setSuccessMessage("Action completed successfully");
      setShowActionMenu(null);
      setShowLogSessionModal(false);
      setTimeout(() => setSuccessMessage(""), 3000);
    },
    onError: () => {
      setError("Failed to perform action");
      setTimeout(() => setError(""), 3000);
    },
  });

  const handleDelete = (appointment) => {
    setSelectedAppointment(appointment);
    setShowDeleteModal(true);
  };

  const confirmDelete = () => {
    if (selectedAppointment) {
      deleteMutation.mutate(selectedAppointment.walkin_id);
    }
  };

  const handleAction = (appointment, action) => {
    setShowActionMenu(null);
    let status = appointment.status;
    if (action === "confirm") status = "confirmed";
    else if (action === "complete") status = "completed";
    else if (action === "cancel") status = "cancelled";
    else if (action === "no-show") status = "no-show";

    updateStatusMutation.mutate({
      id: appointment.walkin_id,
      status,
    });
  };

  const handleNoteClick = (appointment) => {
    setSelectedAppointment(appointment);
    setShowLogSessionModal(true);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-800 border border-yellow-300";
      case "confirmed":
        return "bg-blue-100 text-blue-800 border border-blue-300";
      case "completed":
        return "bg-green-100 text-green-800 border border-green-300";
      case "cancelled":
        return "bg-red-100 text-red-800 border border-red-300";
      case "no-show":
        return "bg-gray-100 text-gray-800 border border-gray-300";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatTime = (timeStr) => {
    const [hours, minutes] = timeStr.split(":");
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  // Filter appointments based on search criteria
  const filteredAppointments = appointments.filter((appointment) => {
    let matchesDate = true;
    let matchesSessionType = true;
    let matchesFilter = true;

    if (searchDate) {
      matchesDate = appointment.date === searchDate;
    }

    if (searchSessionType) {
      matchesSessionType =
        appointment.session_type_details?.slug === searchSessionType;
    }

    if (selectedFilter === "today") {
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(
        now.getMonth() + 1
      ).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      matchesFilter = appointment.date === todayStr;
    } else if (selectedFilter === "confirmed") {
      matchesFilter = appointment.status === "confirmed";
    } else if (selectedFilter === "completed") {
      matchesFilter = appointment.status === "completed";
    } else if (selectedFilter === "cancelled") {
      matchesFilter = appointment.status === "cancelled";
    }   

    return matchesDate && matchesSessionType && matchesFilter;
  });

  // Calculate statistics
  const today = (() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  })();
  const stats = {
    total: appointments.length,
    confirmed: appointments.filter((a) => a.status === "confirmed").length,
    completed: appointments.filter((a) => a.status === "completed").length,
    today: appointments.filter((a) => a.date === today).length,
    cancelled: appointments.filter((a) => a.status === "cancelled").length,
  };

  // Calendar helper functions
  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    return { daysInMonth, startingDayOfWeek, year, month };
  };

  const getAppointmentsForDate = (dateStr) => {
    return appointments.filter((a) => a.date === dateStr);
  };

  const getDateStatus = (dateStr) => {
    const dayAppointments = getAppointmentsForDate(dateStr);
    if (dayAppointments.length === 0) return "none";
    if (dayAppointments.length >= 10) return "full"; // Fully booked if 10+ appointments
    return "has"; // Has appointments
  };

  const handleDateClick = (dateStr) => {
    const dayAppointments = getAppointmentsForDate(dateStr);
    if (dayAppointments.length > 0) {
      setSelectedDateAppointments({
        date: dateStr,
        appointments: dayAppointments,
      });
    }
  };

  const handleFilterClick = (filter) => {
    setSelectedFilter(filter);
    setSearchDate("");
    setSearchSessionType("");
  };

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 font-['Poppins']">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
              Manage Appointments
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              View and manage all user appointments.
            </p>
          </div>
          <div className="w-full md:w-auto">
            <button
              onClick={() => setShowAddModal(true)}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-3 px-6 rounded-xl shadow-lg hover:shadow-xl transition-all duration-200"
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
                  d="M12 4v16m8-8H4"
                />
              </svg>
              Add Appointment
            </button>
          </div>
        </div>

        {/* Summary Dashboard & Calendar */}
        <div className="grid grid-cols-1 lg:grid-cols-6 gap-3 mb-6">
          {/* Left: Calendar */}
          <div className="lg:col-span-4 bg-white rounded-xl md:rounded-2xl shadow-sm p-2 md:p-3 border border-gray-100">
            <div className="flex items-center justify-between mb-1.5 md:mb-2">
              <button
                onClick={() =>
                  setCurrentMonth(
                    new Date(
                      currentMonth.getFullYear(),
                      currentMonth.getMonth() - 1,
                      1
                    )
                  )
                }
                className="p-1.5 md:p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-600 hover:text-gray-900"
              >
                <svg
                  className="w-4 h-4 md:w-5 md:h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
              </button>
              <h2 className="text-lg md:text-xl font-bold text-gray-900">
                {currentMonth.toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </h2>
              <button
                onClick={() =>
                  setCurrentMonth(
                    new Date(
                      currentMonth.getFullYear(),
                      currentMonth.getMonth() + 1,
                      1
                    )
                  )
                }
                className="p-1.5 md:p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-600 hover:text-gray-900"
              >
                <svg
                  className="w-4 h-4 md:w-5 md:h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </button>
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-1 md:gap-2">
              {/* Day headers */}
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div
                  key={day}
                  className="text-center text-xs md:text-sm font-semibold text-gray-600 pb-1 md:pb-2"
                >
                  {day}
                </div>
              ))}

              {/* Calendar days */}
              {(() => {
                const { daysInMonth, startingDayOfWeek, year, month } =
                  getDaysInMonth(currentMonth);
                const days = [];

                // Empty cells for days before month starts
                for (let i = 0; i < startingDayOfWeek; i++) {
                  days.push(<div key={`empty-${i}`} className="h-8 md:h-8" />);
                }

                // Days of the month
                for (let day = 1; day <= daysInMonth; day++) {
                  const dateStr = `${year}-${String(month + 1).padStart(
                    2,
                    "0"
                  )}-${String(day).padStart(2, "0")}`;
                  const status = getDateStatus(dateStr);
                  const isToday = dateStr === today;

                  days.push(
                    <button
                      key={day}
                      onClick={() => handleDateClick(dateStr)}
                      disabled={status === "none"}
                      className={`h-8 md:h-8 rounded-lg md:rounded-xl flex flex-col items-center justify-center transition-all duration-200 relative text-xs md:text-sm font-medium
                        ${
                          isToday
                            ? "bg-green-100 border-2 border-green-500 text-green-700"
                            : status !== "none"
                            ? "border-2 border-gray-200 hover:border-green-400 hover:bg-green-50 cursor-pointer"
                            : "border border-gray-200 text-gray-400 cursor-default"
                        }`}
                    >
                      <span>{day}</span>
                      {status === "has" && (
                        <div
                          className="absolute bottom-0.5 md:bottom-0.5 w-1 md:w-1 h-1 md:h-1 rounded-full bg-yellow-500"
                          title="Has appointments"
                        />
                      )}
                      {status === "full" && (
                        <div
                          className="absolute bottom-0.5 md:bottom-0.5 w-1 md:w-1 h-1 md:h-1 rounded-full bg-red-500 animate-pulse"
                          title="Fully booked"
                        />
                      )}
                    </button>
                  );
                }

                return days;
              })()}
            </div>

            {/* Legend */}
            <div className="flex items-center justify-center gap-3 md:gap-4 mt-1.5 md:mt-2 pt-1.5 md:pt-2 border-t border-gray-200">
              <div className="flex items-center gap-1.5 md:gap-2">
                <div className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-yellow-500" />
                <span className="text-xs md:text-sm text-gray-600 font-medium">
                  Has Appointments
                </span>
              </div>
              <div className="flex items-center gap-1.5 md:gap-2">
                <div className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-red-500 animate-pulse" />
                <span className="text-xs md:text-sm text-gray-600 font-medium">
                  Fully Booked
                </span>
              </div>
            </div>
          </div>

          {/* Right: 5 Summary Boxes */}
          <div className="lg:col-span-2 flex flex-col gap-1">
            {/* Total Appointments */}
            <button
              onClick={() => handleFilterClick("all")}
              className={`rounded-lg shadow-sm px-3 py-1.5 text-left hover:shadow-md transition-all duration-200 ${
                selectedFilter === "all" ? "ring-2 ring-green-300" : ""
              }`}
              style={{ backgroundColor: "#EDF8E9" }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p
                    className="text-xs font-medium"
                    style={{ color: "#238D45" }}
                  >
                    Total
                  </p>
                  <p
                    className="text-2xl font-bold"
                    style={{ color: "#238D45" }}
                  >
                    {stats.total}
                  </p>
                </div>
                <svg
                  className="w-5 h-5"
                  style={{ color: "#238D45" }}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                  />
                </svg>
              </div>
              <p className="text-[10px]" style={{ color: "#238D45" }}>
                All Appointments
              </p>
            </button>

            {/* Today's Appointments */}
            <button
              onClick={() => handleFilterClick("today")}
              className={`rounded-lg shadow-sm px-3 py-1.5 text-left hover:shadow-md transition-all duration-200 ${
                selectedFilter === "today" ? "ring-2 ring-green-300" : ""
              }`}
              style={{ backgroundColor: "#BAE4B3" }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p
                    className="text-xs font-medium"
                    style={{ color: "#238D45" }}
                  >
                    Today
                  </p>
                  <p
                    className="text-2xl font-bold"
                    style={{ color: "#238D45" }}
                  >
                    {stats.today}
                  </p>
                </div>
                <svg
                  className="w-5 h-5"
                  style={{ color: "#238D45" }}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <p className="text-[10px]" style={{ color: "#238D45" }}>
                Due today
              </p>
            </button>

            {/* Confirmed Appointments */}
            <button
              onClick={() => handleFilterClick("confirmed")}
              className={`rounded-lg shadow-sm px-3 py-1.5 text-white text-left hover:shadow-md transition-all duration-200 ${
                selectedFilter === "confirmed" ? "ring-2 ring-green-300" : ""
              }`}
              style={{ backgroundColor: "#74C476" }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium opacity-90">Confirmed</p>
                  <p className="text-2xl font-bold">{stats.confirmed}</p>
                </div>
                <svg
                  className="w-5 h-5 opacity-70"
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
              </div>
              <p className="text-[10px] opacity-80">Scheduled</p>
            </button>

            {/* Completed Appointments */}
            <button
              onClick={() => handleFilterClick("completed")}
              className={`rounded-lg shadow-sm px-3 py-1.5 text-white text-left hover:shadow-md transition-all duration-200 ${
                selectedFilter === "completed" ? "ring-2 ring-green-300" : ""
              }`}
              style={{ backgroundColor: "#238D45" }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium opacity-90">Completed</p>
                  <p className="text-2xl font-bold">{stats.completed}</p>
                </div>
                <svg
                  className="w-5 h-5 opacity-70"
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
              </div>
              <p className="text-[10px] opacity-80">Finished</p>
            </button>

            {/* Cancelled Appointments */}
            <button
              onClick={() => handleFilterClick("cancelled")}
              className={`rounded-lg shadow-sm px-3 py-1.5 text-white text-left hover:shadow-md transition-all duration-200 ${
                selectedFilter === "cancelled" ? "ring-2 ring-red-300" : ""
              }`}
              style={{ backgroundColor: "#E74C3C" }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium opacity-90">Cancelled</p>
                  <p className="text-2xl font-bold">{stats.cancelled}</p>
                </div>
                <svg
                  className="w-5 h-5 opacity-70"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </div>
              <p className="text-[10px] opacity-80">Not attended</p>
            </button>
          </div>
        </div>

        {/* Date Appointments Modal */}
        {selectedDateAppointments && (
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn"
            onClick={() => setSelectedDateAppointments(null)}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl p-6 max-w-3xl w-full max-h-[80vh] overflow-y-auto animate-slideUp"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-5 pb-4 border-b border-gray-200">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 mb-1">
                    {formatDate(selectedDateAppointments.date)}
                  </h2>
                  <p className="text-sm text-gray-500">
                    {selectedDateAppointments.appointments.length} appointment
                    {selectedDateAppointments.appointments.length !== 1
                      ? "s"
                      : ""}{" "}
                    scheduled
                  </p>
                </div>
                <button
                  onClick={() => setSelectedDateAppointments(null)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <svg
                    className="w-6 h-6 text-gray-500"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
              <div className="space-y-3">
                {selectedDateAppointments.appointments
                  .sort((a, b) => a.time.localeCompare(b.time))
                  .map((appointment) => (
                    <div
                      key={appointment.walkin_id}
                      className="flex items-center justify-between p-4 bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl hover:from-green-50 hover:to-green-100 transition-all duration-200 border border-gray-200 hover:border-green-300 hover:shadow-md"
                    >
                      <div className="flex items-center gap-4 flex-1">
                        <div className="flex items-center justify-center w-16 h-16 bg-white rounded-lg shadow-sm border-2 border-green-500">
                          <div className="text-center">
                            <div className="text-lg font-bold text-green-600">
                              {formatTime(appointment.time).split(" ")[0]}
                            </div>
                            <div className="text-xs text-gray-500">
                              {formatTime(appointment.time).split(" ")[1]}
                            </div>
                          </div>
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-bold text-gray-900 text-lg">
                              {appointment.student_name}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusColor(
                                appointment.status
                              )}`}
                            >
                              {appointment.status === "no-show"
                                ? "No Show"
                                : appointment.status.charAt(0).toUpperCase() +
                                  appointment.status.slice(1)}
                            </span>
                          </div>
                          <div className="text-sm text-gray-600">
                            📋{" "}
                            {appointment.session_type_details?.name ||
                              appointment.session_type}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setSelectedAppointment(appointment);
                          setShowEditModal(true);
                          setSelectedDateAppointments(null);
                        }}
                        className="p-3 text-blue-600 hover:bg-blue-50 rounded-xl transition-colors border-2 border-transparent hover:border-blue-200"
                        title="View Details"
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
                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                          />
                        </svg>
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* Search Filters */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6 border border-green-100">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Filter by Date (Month/Day/Year)
              </label>
              <input
                type="date"
                value={searchDate}
                onChange={(e) => setSearchDate(e.target.value)}
                className="w-full px-4 py-3 bg-white text-gray-900 border-2 border-green-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Filter by Session Type
              </label>
              <select
                value={searchSessionType}
                onChange={(e) => setSearchSessionType(e.target.value)}
                className="w-full px-4 py-3 bg-white text-gray-900 border-2 border-green-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 capitalize"
              >
                <option value="">All Session Types</option>
                <option value="individual-counseling">
                  Individual Counseling
                </option>
                <option value="group-counseling">Group Counseling</option>
                <option value="group-therapy">Group Therapy</option>
                <option value="others">Others</option>
              </select>
            </div>
          </div>
          {(searchDate || searchSessionType) && (
            <div className="mt-4 flex items-center justify-between">
              <p className="text-sm text-gray-600">
                Showing {filteredAppointments.length} of {appointments.length}{" "}
                appointments
              </p>
              <button
                onClick={() => {
                  setSearchDate("");
                  setSearchSessionType("");
                }}
                className="text-sm text-green-600 hover:text-green-700 font-medium flex items-center gap-1"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
                Clear Filters
              </button>
            </div>
          )}
        </div>

        {/* Messages */}
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl">
            {error}
          </div>
        )}
        {successMessage && (
          <div className="mb-4 p-4 bg-green-50 border border-green-200 text-green-700 rounded-xl">
            {successMessage}
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-green-100">
          {isLoading ? (
            <div className="p-8 text-center text-gray-500">Loading...</div>
          ) : appointments.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              No appointments found
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gradient-to-r from-green-500 to-emerald-500 text-white">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-semibold">
                      Student
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold">
                      Date & Time
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold">
                      Session Type
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold">
                      Status
                    </th>
                    <th className="px-6 py-4 text-center text-sm font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-green-100">
                  {filteredAppointments.length === 0 ? (
                    <tr>
                      <td
                        colSpan="5"
                        className="px-6 py-12 text-center text-gray-500"
                      >
                        <div className="flex flex-col items-center gap-3">
                          <svg
                            className="w-16 h-16 text-gray-300"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                            />
                          </svg>
                          <p className="text-lg font-medium">
                            {appointments.length === 0
                              ? "No appointments yet"
                              : "No appointments match your search"}
                          </p>
                          {appointments.length > 0 && (
                            <button
                              onClick={() => {
                                setSearchDate("");
                                setSearchSessionType("");
                              }}
                              className="text-green-600 hover:text-green-700 font-medium"
                            >
                              Clear filters
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredAppointments.map((appointment, index) => (
                      <tr
                        key={appointment.walkin_id}
                        className={`hover:bg-green-50 transition-colors ${
                          index % 2 === 0 ? "bg-white" : "bg-green-50/30"
                        }`}
                      >
                        <td className="px-6 py-4">
                          <div className="font-medium text-gray-900">
                            {appointment.student_name || "N/A"}
                          </div>
                          <div className="text-sm text-gray-500">
                            {appointment.student_id || "N/A"}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-gray-700">
                          {formatDate(appointment.date)} at{" "}
                          {formatTime(appointment.time)}
                        </td>
                        <td className="px-6 py-4">
                          <span className="capitalize text-gray-700">
                            {appointment.session_type_details?.slug ===
                              "others" && appointment.session_type_other
                              ? appointment.session_type_other
                              : appointment.session_type_details?.name ||
                                appointment.session_type}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${getStatusColor(
                              appointment.status
                            )}`}
                          >
                            {appointment.status === "no-show"
                              ? "No Show"
                              : appointment.status}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex justify-center gap-2 relative">
                            <button
                              onClick={() => {
                                setSelectedAppointment(appointment);
                                setShowEditModal(true);
                              }}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Edit"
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
                                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                />
                              </svg>
                            </button>
                            <button
                              onClick={() => handleDelete(appointment)}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete"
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
                                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                />
                              </svg>
                            </button>
                            <button
                              onClick={() =>
                                setShowActionMenu(
                                  showActionMenu === appointment.walkin_id
                                    ? null
                                    : appointment.walkin_id
                                )
                              }
                              className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                              title="Actions"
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
                                  d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"
                                />
                              </svg>
                            </button>
                            <button
                              onClick={() => handleNoteClick(appointment)}
                              className={`p-2 rounded-lg transition-colors ${
                                appointment.session_log
                                  ? "text-green-600 bg-green-50 hover:bg-green-100"
                                  : "text-gray-400 hover:text-purple-600 hover:bg-purple-50"
                              }`}
                              title={
                                appointment.session_log
                                  ? "View/Edit Session Log"
                                  : "Add Session Log"
                              }
                            >
                              <svg
                                className="w-5 h-5"
                                fill={
                                  appointment.session_log
                                    ? "currentColor"
                                    : "none"
                                }
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                />
                              </svg>
                            </button>
                            {showActionMenu === appointment.walkin_id && (
                              <div
                                className={`absolute right-0 ${
                                  index <= 1
                                    ? "top-full mt-2"
                                    : "bottom-full mb-2"
                                } bg-white border border-gray-200 rounded-lg shadow-xl z-50 py-1 w-52`}
                              >
                                <button
                                  onClick={() => handleNoteClick(appointment)}
                                  className="w-full px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                >
                                  <svg
                                    className="w-4 h-4 flex-shrink-0"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                    />
                                  </svg>
                                  Log Session
                                </button>
                                {appointment.status !== "completed" && (
                                  <>
                                    <button
                                      onClick={() =>
                                        handleAction(appointment, "complete")
                                      }
                                      className="w-full px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                    >
                                      <svg
                                        className="w-4 h-4 flex-shrink-0"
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
                                      Mark as Completed
                                    </button>
                                    <button
                                      onClick={() =>
                                        handleAction(appointment, "cancel")
                                      }
                                      className="w-full px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                    >
                                      <svg
                                        className="w-4 h-4 flex-shrink-0"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M6 18L18 6M6 6l12 12"
                                        />
                                      </svg>
                                      Cancel
                                    </button>
                                    <button
                                      onClick={() =>
                                        handleAction(appointment, "no-show")
                                      }
                                      className="w-full px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                    >
                                      <svg
                                        className="w-4 h-4 flex-shrink-0"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                        />
                                      </svg>
                                      Mark as No Show
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showAddModal && (
        <AddAppointmentModal
          isOpen={showAddModal}
          onClose={() => {
            setShowAddModal(false);
          }}
          users={users}
          onSuccess={() => {
            queryClient.invalidateQueries(["walkin-appointments"]);
            setSuccessMessage("Appointment added successfully");
            setShowAddModal(false);
            setTimeout(() => setSuccessMessage(""), 3000);
          }}
          onError={(err) => {
            setError(err);
            setTimeout(() => setError(""), 3000);
          }}
        />
      )}

      {showEditModal && (
        <EditAppointmentModal
          isOpen={showEditModal}
          onClose={() => {
            setShowEditModal(false);
            setSelectedAppointment(null);
          }}
          appointment={selectedAppointment}
          users={users}
          onSuccess={() => {
            queryClient.invalidateQueries(["walkin-appointments"]);
            setSuccessMessage("Appointment updated successfully");
            setShowEditModal(false);
            setSelectedAppointment(null);
            setTimeout(() => setSuccessMessage(""), 3000);
          }}
          onError={(err) => {
            setError(err);
            setTimeout(() => setError(""), 3000);
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-md w-full">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              Delete Appointment
            </h2>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this appointment for{" "}
              <span className="font-semibold">
                {selectedAppointment?.student_name}
              </span>
              ?
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log Session Modal */}
      {showLogSessionModal && selectedAppointment && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-2xl w-full">
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-green-500 text-white p-2 rounded-lg">
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {selectedAppointment.session_log
                    ? "View/Edit Session Log"
                    : "Add Session Log"}
                </h2>
                <p className="text-sm text-gray-600">
                  {selectedAppointment.student_name} -{" "}
                  {formatDate(selectedAppointment.date)}
                </p>
              </div>
            </div>

            {selectedAppointment.session_log && (
              <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-xl">
                <div className="flex items-start gap-2 mb-2">
                  <svg
                    className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-green-800">
                      Session log already exists
                    </p>
                    <p className="text-xs text-green-700 mt-1">
                      You can view the current notes below and edit them if
                      needed.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.target);
                const logValue = formData.get("session_log");
                updateStatusMutation.mutate({
                  id: selectedAppointment.walkin_id,
                  status: selectedAppointment.session_log
                    ? selectedAppointment.status
                    : "completed",
                  session_log: logValue,
                });
              }}
            >
              <div className="mb-6">
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Session Notes <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="session_log"
                  rows={10}
                  required
                  placeholder="Enter session notes, observations, and key points discussed..."
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 resize-none"
                  defaultValue={selectedAppointment.session_log || ""}
                />
              </div>
              <div className="flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowLogSessionModal(false);
                    setSelectedAppointment(null);
                  }}
                  className="px-6 py-3 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateStatusMutation.isPending}
                  className="px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                >
                  {updateStatusMutation.isPending
                    ? "Saving..."
                    : selectedAppointment.session_log
                    ? "Update Log"
                    : "Save & Complete"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminAppointment;
