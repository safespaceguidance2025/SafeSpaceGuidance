import axios from "axios";
import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { getCookie, API_BASE } from "../UserContext.jsx";

function AddAppointmentModal({ isOpen, onClose, users, onSuccess, onError }) {
  // Initialize calendar to current month
  const today = new Date();
  const [currentDate, setCurrentDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState("");
  const [bookedTimes, setBookedTimes] = useState([]);
  const [availableTimeSlots, setAvailableTimeSlots] = useState([]);
  const [loadingTimeSlots, setLoadingTimeSlots] = useState(false);
  const [appointmentCounts, setAppointmentCounts] = useState({});
  const [formData, setFormData] = useState({
    student_name: "",
    student_id: "",
    email: "",
    phone: "",
    date: "",
    time: "",
    session_type: "individual-counseling",
    session_type_other: "",
    reason_for_visit: "",
    admin_notes: "",
    status: "confirmed",
  });

  // Fetch available time slots for selected date from API
  const fetchAvailableTimeSlots = async (date) => {
    setLoadingTimeSlots(true);
    try {
      const res = await axios.get(`${API_BASE}/appointment/available-hours/for_date/`, {
        params: { date },
        headers: { "X-CSRFToken": getCookie("csrftoken") },
        withCredentials: true,
      });
      
      // Extract ALL time slots from the response (not filtered by is_available)
      let slots = res.data.time_slots.map(slot => slot.time);
      
      // If no slots returned from API, use default 8 AM - 8 PM (excluding 12:00 PM lunch)
      if (slots.length === 0) {
        slots = [
          "08:00", "09:00", "10:00", "11:00",
          // 12:00 PM is lunch break
          "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"
        ];
      }
      
      // Ensure 8:00 PM (20:00) is always included if not in the list
      if (!slots.includes("20:00")) {
        slots.push("20:00");
        slots.sort(); // Keep slots in chronological order
      }
      
      setAvailableTimeSlots(slots);
      
      // Get booked times
      const booked = res.data.time_slots
        .filter(slot => slot.is_booked)
        .map(slot => slot.time);
      setBookedTimes(booked);
      console.log('Booked times for', date, ':', booked);
      console.log('All time slots:', res.data.time_slots);
    } catch (err) {
      console.error("Failed to fetch available time slots", err);
      // Fallback: use default hours 8 AM - 8 PM (excluding 12:00 PM)
      setAvailableTimeSlots([
        "08:00", "09:00", "10:00", "11:00",
        "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"
      ]);
      fetchBookedTimes(date);
    } finally {
      setLoadingTimeSlots(false);
    }
  };

  // Fetch booked times for selected date (fallback method)
  const fetchBookedTimes = async (date) => {
    try {
      const res = await axios.get(`${API_BASE}/appointment/walkin/`, {
        params: { date },
        headers: { "X-CSRFToken": getCookie("csrftoken") },
        withCredentials: true,
      });
      const times = res.data.map(apt => apt.time.substring(0, 5));
      setBookedTimes(times);
    } catch (err) {
      console.error("Failed to fetch booked times", err);
    }
  };

  // Fetch appointment counts for the current month
  const fetchMonthAppointments = async (year, month) => {
    try {
      const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`;
      const lastDay = new Date(year, month + 1, 0).getDate();
      const endDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      
      const res = await axios.get(`${API_BASE}/appointment/walkin/`, {
        headers: { "X-CSRFToken": getCookie("csrftoken") },
        withCredentials: true,
      });
      
      // Count appointments per date
      const counts = {};
      res.data.forEach(apt => {
        if (apt.date >= startDate && apt.date <= endDate && apt.status !== 'cancelled') {
          counts[apt.date] = (counts[apt.date] || 0) + 1;
        }
      });
      
      setAppointmentCounts(counts);
    } catch (err) {
      console.error("Failed to fetch month appointments", err);
    }
  };

  const mutation = useMutation({
    mutationFn: async (data) => {
      const res = await axios.post(
        `${API_BASE}/appointment/walkin/`,
        data,
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res.data;
    },
    onSuccess: () => {
      onSuccess();
      onClose();
      resetForm();
    },
    onError: (err) => {
      onError(err.response?.data?.detail || "Failed to create appointment");
    },
  });

  const resetForm = () => {
    setFormData({
      student_name: "",
      student_id: "",
      email: "",
      phone: "",
      date: "",
      time: "",
      session_type: "individual-counseling",
      session_type_other: "",
      reason_for_visit: "",
      admin_notes: "",
      status: "confirmed",
    });
    setSelectedDate("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

  const formatTimeDisplay = (time) => {
    const [hours, minutes] = time.split(":");
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? "PM" : "AM";
    const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const handleTimeSelect = (time) => {
    if (!bookedTimes.includes(time) && !isPastTime(time) && availableTimeSlots.includes(time)) {
      setFormData({ ...formData, time });
    }
  };

  const isPastTime = (time) => {
    if (!selectedDate) return false;
    
    const now = new Date();
    const [selectedYear, selectedMonth, selectedDay] = selectedDate.split('-').map(Number);
    
    // Only check for past times if the selected date is today
    if (
      selectedDay === now.getDate() &&
      selectedMonth === now.getMonth() + 1 &&
      selectedYear === now.getFullYear()
    ) {
      const [hours, minutes] = time.split(':');
      const timeHour = parseInt(hours);
      const timeMinute = parseInt(minutes);
      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();
      
      // Only disable if the time slot hour has completely passed
      if (timeHour < currentHour) {
        return true;
      }
      return false;
    }
    
    return false;
  };

  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    return { daysInMonth, startingDayOfWeek };
  };

  const previousMonth = () => {
    const newDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1);
    // Admins can view past months to see historical appointments
    setCurrentDate(newDate);
    fetchMonthAppointments(newDate.getFullYear(), newDate.getMonth());
  };

  const nextMonth = () => {
    const newDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1);
    const today = new Date();
    const maxMonth = new Date(today.getFullYear(), today.getMonth() + 3, 0); // 3 months from now
    
    // Don't allow going beyond 3 months for booking purposes
    if (newDate <= maxMonth) {
      setCurrentDate(newDate);
      fetchMonthAppointments(newDate.getFullYear(), newDate.getMonth());
    }
  };

  const handleDateSelect = (day) => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const selected = new Date(year, month, day);
    
    // Format date correctly to avoid timezone issues
    const formattedDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    
    setSelectedDate(formattedDate);
    setFormData({ ...formData, date: formattedDate, time: "" });
    fetchAvailableTimeSlots(formattedDate);
  };

  const isToday = (day) => {
    const today = new Date();
    return (
      day === today.getDate() &&
      currentDate.getMonth() === today.getMonth() &&
      currentDate.getFullYear() === today.getFullYear()
    );
  };

  const isPastDate = (day) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const checkDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    checkDate.setHours(0, 0, 0, 0);
    
    // Check if date is in the past
    if (checkDate < today) return true;
    
    // Check if date is beyond 3 months from today
    const maxDate = new Date(today.getFullYear(), today.getMonth() + 3, today.getDate());
    maxDate.setHours(0, 0, 0, 0);
    if (checkDate > maxDate) return true;
    
    return false;
  };

  const isWeekend = (day) => {
    const checkDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    const dayOfWeek = checkDate.getDay();
    return dayOfWeek === 0 || dayOfWeek === 6; // 0 = Sunday, 6 = Saturday
  };

  const isSelected = (day) => {
    if (!selectedDate) return false;
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const dateToCheck = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return dateToCheck === selectedDate;
  };

  const getDateIndicator = (day) => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const count = appointmentCounts[dateKey] || 0;
    
    if (count === 0) return null;
    
    // Assuming 12 total slots (8 AM - 8 PM excluding lunch = 11 slots)
    const totalSlots = 11;
    if (count >= totalSlots) {
      return 'bg-red-400'; // Fully booked
    } else {
      return 'bg-yellow-400'; // Has appointments
    }
  };

  const { daysInMonth, startingDayOfWeek } = getDaysInMonth(currentDate);
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Load appointments when modal opens or month changes
  useEffect(() => {
    if (isOpen) {
      fetchMonthAppointments(currentDate.getFullYear(), currentDate.getMonth());
    }
  }, [isOpen, currentDate]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="bg-green-500 text-white p-2 rounded-lg">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900">Schedule New Appointment</h2>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 p-2 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Calendar Section */}
              <div className="bg-gray-50 rounded-xl p-6">
                <div className="bg-white rounded-lg p-4 shadow-sm">
                  {/* Calendar Header */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <h3 className="text-lg font-semibold text-gray-900">
                          {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
                        </h3>
                      </div>
                      <p className="text-xs text-blue-600 font-medium ml-7">
                        Book up to 3 months ahead
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={previousMonth}
                        className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={nextMonth}
                        disabled={(() => {
                          const today = new Date();
                          const maxMonth = new Date(today.getFullYear(), today.getMonth() + 3, 0);
                          const nextMonthDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1);
                          return nextMonthDate > maxMonth;
                        })()}
                        className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Day Names */}
                  <div className="grid grid-cols-7 gap-2 mb-2">
                    {dayNames.map((day) => (
                      <div key={day} className="text-center text-xs font-semibold text-gray-600 py-2">
                        {day}
                      </div>
                    ))}
                  </div>

                  {/* Calendar Days */}
                  <div className="grid grid-cols-7 gap-2">
                    {Array.from({ length: startingDayOfWeek }).map((_, index) => (
                      <div key={`empty-${index}`} className="aspect-square" />
                    ))}
                    {Array.from({ length: daysInMonth }).map((_, index) => {
                      const day = index + 1;
                      const isPast = isPastDate(day);
                      const weekend = isWeekend(day);
                      const isDisabled = isPast || weekend;
                      const indicator = getDateIndicator(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => !isDisabled && handleDateSelect(day)}
                          disabled={isDisabled}
                          className={`aspect-square rounded-lg text-sm font-medium transition-all relative ${
                            isDisabled
                              ? "bg-gray-100 text-gray-300 cursor-not-allowed"
                              : isSelected(day)
                              ? "bg-green-500 text-white shadow-lg"
                              : isToday(day)
                              ? "bg-blue-100 text-blue-700 hover:bg-blue-200"
                              : "hover:bg-gray-100 text-gray-700"
                          }`}
                        >
                          {day}
                          {indicator && !isDisabled && (
                            <span className={`absolute bottom-1 left-1/2 transform -translate-x-1/2 w-1.5 h-1.5 rounded-full ${indicator}`}></span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Legend */}
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
                        <span className="text-xs text-gray-600">Has Appointments</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-red-400"></div>
                        <span className="text-xs text-gray-600">Fully Booked</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Time Slots Preview */}
                <div className="mt-6 bg-white rounded-lg p-4 shadow-sm">
                  {selectedDate ? (
                    <div>
                      <div className="flex items-center gap-2 mb-4">
                        <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <h4 className="font-semibold text-gray-900">
                          Available Times - {new Date(selectedDate).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                        </h4>
                      </div>
                      {loadingTimeSlots ? (
                        <div className="text-center py-8">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600 mx-auto"></div>
                          <p className="text-gray-500 mt-2">Loading available times...</p>
                        </div>
                      ) : availableTimeSlots.length === 0 ? (
                        <div className="text-center py-8">
                          <p className="text-gray-500">No available time slots for this date.</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-4 gap-2 max-h-64 overflow-y-auto">
                          {availableTimeSlots.map((time) => {
                            const isBooked = bookedTimes.includes(time);
                            const isPast = isPastTime(time);
                            const isSelected = formData.time === time;
                            
                            // Debug logging
                            if (time === "10:00") {
                              console.log('Checking 10:00 AM:', {
                                time,
                                isBooked,
                                bookedTimes,
                                includes: bookedTimes.includes(time)
                              });
                            }
                            
                            return (
                              <button
                                key={time}
                                type="button"
                                onClick={() => handleTimeSelect(time)}
                                disabled={isBooked || isPast}
                                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                                  isPast
                                    ? "bg-gray-100 text-gray-300 cursor-not-allowed border-2 border-gray-200"
                                    : isBooked
                                    ? "bg-yellow-100 text-yellow-800 cursor-not-allowed border-2 border-yellow-300"
                                    : isSelected
                                    ? "bg-green-500 text-white shadow-md"
                                    : "bg-gray-50 text-gray-700 hover:bg-gray-100 border-2 border-gray-200"
                                }`}
                              >
                                {formatTimeDisplay(time)}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <div className="mt-3 pt-3 border-t border-gray-200 space-y-1">
                        <p className="text-xs text-gray-500 flex items-center gap-2">
                          <span className="w-3 h-3 rounded bg-yellow-100 border-2 border-yellow-300"></span>
                          Booked time slot
                        </p>
                        <p className="text-xs text-gray-500 flex items-center gap-2">
                          <span className="w-3 h-3 rounded bg-gray-100 border-2 border-gray-200"></span>
                          Past time
                        </p>
                        <p className="text-xs text-blue-600 mt-2">
                          <strong>Office Hours:</strong> 8:00 AM - 8:00 PM (12:00 PM lunch break)
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-8 text-gray-400">
                      <svg className="w-16 h-16 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-sm">Select a date to view available times</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Form Section */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Student Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.student_name}
                      onChange={(e) => setFormData({ ...formData, student_name: e.target.value })}
                      required
                      placeholder="Full name"
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Student ID <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.student_id}
                      onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
                      required
                      placeholder="Student ID"
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                      placeholder="student@email.com"
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Phone</label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="Phone number"
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Session Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.session_type}
                    onChange={(e) => {
                      setFormData({ ...formData, session_type: e.target.value, session_type_other: "" });
                    }}
                    required
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 capitalize"
                  >
                    <option value="individual-counseling">Individual Counseling</option>
                    <option value="group-counseling">Group Counseling</option>
                    <option value="group-therapy">Group Therapy</option>
                    <option value="others">Others</option>
                  </select>
                </div>

                {formData.session_type === "others" && (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Specify Session Type <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.session_type_other}
                      onChange={(e) => setFormData({ ...formData, session_type_other: e.target.value })}
                      required={formData.session_type === "others"}
                      placeholder="Enter session type"
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Time <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="time"
                    value={formData.time}
                    onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                    required
                    readOnly
                    placeholder="Select from available times"
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 bg-gray-50 cursor-pointer"
                    onClick={(e) => e.target.blur()}
                  />
                  <p className="text-xs text-gray-500 mt-1">Click a time slot from the calendar to select</p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Reason for Visit
                  </label>
                  <textarea
                    rows={3}
                    value={formData.reason_for_visit}
                    onChange={(e) => setFormData({ ...formData, reason_for_visit: e.target.value })}
                    placeholder="Brief description of the session purpose"
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 resize-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Admin Notes
                  </label>
                  <textarea
                    rows={3}
                    value={formData.admin_notes}
                    onChange={(e) => setFormData({ ...formData, admin_notes: e.target.value })}
                    placeholder="Private notes (optional)"
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 resize-none"
                  />
                </div>

                <div className="flex gap-3 justify-end pt-4">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-6 py-3 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl font-semibold transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={mutation.isPending}
                    className="px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                  >
                    {mutation.isPending ? "Creating..." : "Create Appointment"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default AddAppointmentModal;
