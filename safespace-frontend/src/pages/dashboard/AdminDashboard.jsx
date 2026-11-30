import { useEffect, useContext } from "react";
import UserContext, { API_BASE, getCookie } from "../../UserContext.jsx";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import appointmentIcon from "../../assets/appointment.png";
import sessionIcon from "../../assets/session.png";
import visitorIcon from "../../assets/visitor.png";
import nearExpiryIcon from "../../assets/near_expired.png";
import expiredIcon from "../../assets/deactivate.png";

function AdminDashboard() {
  const { user } = useContext(UserContext);

  useEffect(() => {
    document.title = "Staff Dashboard | SafeSpace";
  }, []);

  const displayName =
    user?.first_name || user?.last_name
      ? `${user.first_name || ""} ${user.last_name || ""}`.trim()
      : "Admin";

  const fetchTodayVisitors = async () => {
    const res = await axios.get(
      `${API_BASE}/visitor_logbook/get_today_visitors/`,
      {
        withCredentials: true,
      }
    );
    return res.data.visitors || [];
  };

  const fetchAppointments = async () => {
    const res = await axios.get(`${API_BASE}/appointment/walkin/`, {
      headers: { "X-CSRFToken": getCookie("csrftoken") },
      withCredentials: true,
    });
    return res.data;
  };

  const { data: visitors = [], isLoading: visitorsLoading } = useQuery({
    queryKey: ["visitor_logbook"],
    queryFn: fetchTodayVisitors,
    refetchInterval: 1000 * 30,
    staleTime: 1000 * 20,
  });

  const { data: appointments = [], isLoading: appointmentsLoading } = useQuery({
    queryKey: ["walkin-appointments"],
    queryFn: fetchAppointments,
    refetchInterval: 1000 * 30,
    staleTime: 1000 * 20,
  });

  const visitorsCount = Array.isArray(visitors) ? visitors.length : 0;

  // Filter today's appointments
  const today = new Date().toISOString().split('T')[0];
  const todayAppointments = appointments.filter(apt => apt.date === today && apt.status !== 'cancelled');
  const completedSessions = appointments.filter(apt => apt.date === today && apt.status === 'completed');

  const formatTime = (timeStr) => {
    const [hours, minutes] = timeStr.split(":");
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? "PM" : "AM";
    const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const stats = [
    {
      title: "Today's Appointments",
      value: todayAppointments.length,
      bg: "bg-[#E5F8E0]",
      textColor: "text-gray-800",
      iconBg: "bg-[#E5F8E0]",
      icon: (
        <img src={appointmentIcon} alt="appointments" className="w-10 h-10" />
      ),
    },
    {
      title: "Completed Sessions",
      value: completedSessions.length,
      bg: "bg-[#A1D99B]",
      textColor: "text-gray-800",
      iconBg: "bg-[#A1D99B]",
      icon: <img src={sessionIcon} alt="sessions" className="w-10 h-10" />,
    },
    {
      title: "Today's Visitors",
      value: visitorsCount,
      bg: "bg-[#31A354]",
      textColor: "text-white",
      iconBg: "bg-[#31A354]",
      icon: <img src={visitorIcon} alt="visitors" className="w-10 h-10" />,
    },
    // Near expiration (click arrow to manage users)
    {
      title: "Near Expiration",
      value: 0,
      bg: "bg-gradient-to-r from-yellow-400 to-orange-400",
      textColor: "text-white",
      iconBg: "bg-gradient-to-r from-yellow-400 to-orange-400",
      icon: (
        <img src={nearExpiryIcon} alt="near expiration" className="w-10 h-10" />
      ),
      actionKey: "near",
    },
    // Expired users
    {
      title: "Expired Users",
      value: 0,
      bg: "bg-gradient-to-r from-rose-500 to-rose-400",
      textColor: "text-white",
      iconBg: "bg-gradient-to-r from-rose-500 to-rose-400",
      icon: <img src={expiredIcon} alt="expired" className="w-10 h-10" />,
      actionKey: "expired",
    },
  ];

  const navigate = useNavigate();

  // Fetch near expiration count
  const fetchNearExpiration = async () => {
    const res = await axios.get(`${API_BASE}/accounts/count_near_expiration/`, {
      withCredentials: true,
    });
    return res.data?.near_expiration_count ?? 0;
  };

  const { data: nearExpirationCount = 0, isLoading: nearLoading } = useQuery({
    queryKey: ["count_near_expiration"],
    queryFn: fetchNearExpiration,
    staleTime: 1000 * 30,
  });

  // Fetch expired users count
  const fetchExpiredCount = async () => {
    const res = await axios.get(`${API_BASE}/accounts/list_expired_access/`, {
      withCredentials: true,
    });
    return res.data?.count ?? 0;
  };

  const { data: expiredCount = 0, isLoading: expiredLoading } = useQuery({
    queryKey: ["expired_users_count"],
    queryFn: fetchExpiredCount,
    staleTime: 1000 * 30,
  });

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 font-['Poppins']">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
            Staff Overview
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Welcome back, {displayName}. Here's a summary of today's activity.
          </p>
        </div>

        {/* Statistic Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6 items-stretch">
          {stats.map((s) => {
            let displayValue = s.value;
            if (s.actionKey === "near")
              displayValue = nearLoading ? "..." : nearExpirationCount;
            if (s.actionKey === "expired")
              displayValue = expiredLoading ? "..." : expiredCount;

            return (
              <div key={s.title} className="flex flex-col">
                <div
                  className={`rounded-md p-5 ${s.bg} ${s.textColor} shadow-lg flex items-center justify-between h-24`}
                >
                  <div>
                    <div className="text-sm font-medium opacity-90">
                      {s.title}
                    </div>
                    <div className="mt-1 text-2xl font-extrabold tracking-tight">
                      {displayValue}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center justify-center w-14 h-14">
                      {s.icon}
                    </div>
                  </div>
                </div>

                {s.actionKey === "expired" ? (
                  <div className="mt-3 flex justify-end">
                    <button
                      onClick={() => navigate("/manage_user")}
                      className="inline-flex items-center gap-1 bg-green-500 hover:bg-green-600 text-white font-semibold py-1 px-3 rounded-full shadow-md transition text-sm"
                    >
                      Manage Expired
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-3 w-3"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M17 8l4 4m0 0l-4 4m4-4H3"
                        />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <div className="mt-3" />
                )}
              </div>
            );
          })}
        </div>

        {/* Tables */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Appointments Table */}
          <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-100">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <img
                src={appointmentIcon}
                alt="appointments"
                className="w-5 h-5"
              />
              Today's Scheduled Appointments
            </h3>
            <div className="mt-4 overflow-x-auto">
              {appointmentsLoading ? (
                <div className="py-8 text-center text-sm text-gray-500">
                  Loading...
                </div>
              ) : todayAppointments.length === 0 ? (
                <div className="py-8 text-center text-sm text-gray-500">
                  No appointments scheduled for today
                </div>
              ) : (
                <div className="space-y-3">
                  {todayAppointments.map((apt) => (
                    <div
                      key={apt.walkin_id}
                      className="bg-gradient-to-r from-green-50 to-emerald-50 border-l-4 border-green-500 rounded-lg p-4 hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-semibold text-gray-900">
                              {apt.student_name}
                            </h4>
                            <span className="text-xs text-gray-500">
                              {apt.student_id}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600 mb-2">
                            {apt.session_type_details?.slug === "others" && apt.session_type_other
                              ? apt.session_type_other
                              : (apt.session_type_details?.name || apt.session_type)}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            {formatDate(apt.date)} at {formatTime(apt.time)}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Visitors Table */}
          <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-100">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <img src={visitorIcon} alt="waiting" className="w-5 h-5" />
              Today's Visitors
            </h3>

            <div className="mt-4 overflow-x-auto">
              {visitorsLoading ? (
                <div className="py-8 text-center text-sm text-gray-500">
                  Loading...
                </div>
              ) : visitors.length === 0 ? (
                <div className="py-8 text-center text-sm text-gray-500">
                  No visitors today
                </div>
              ) : (
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr className="text-xs text-gray-500 border-b">
                      <th className="py-3 px-2">Name</th>
                      <th className="py-3 px-2">Program</th>
                      <th className="py-3 px-2 text-center">Purpose</th>
                      <th className="py-3 px-2">Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visitors.map((w) => (
                      <tr
                        key={w.id}
                        className="border-b last:border-b-0 hover:bg-gray-50"
                      >
                        <td className="py-3 px-2 text-gray-800">
                          {w.fullname || "-"}
                        </td>
                        <td className="py-3 px-2 text-center text-gray-800">
                          {w.program || "-"}
                        </td>
                        <td className="py-3 px-2 text-gray-800 text-center">
                          {w.purpose || "-"}
                        </td>
                        <td className="py-3 px-2 text-gray-700 max-w-md break-words">
                          {w.description || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminDashboard;
