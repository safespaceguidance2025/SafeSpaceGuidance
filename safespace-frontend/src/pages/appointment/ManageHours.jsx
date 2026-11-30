import { useState, useEffect } from "react";
import axios from "axios";
import { getCookie, API_BASE } from "../../UserContext.jsx";

function ManageHours() {
  const [hours, setHours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingHour, setEditingHour] = useState(null);
  const [formData, setFormData] = useState({
    day_of_week: "monday",
    start_time: "08:00",
    end_time: "12:00",
    is_active: true,
  });

  useEffect(() => {
    document.title = "Manage Hours | SafeSpace";
  }, []);

  const dayOptions = [
    { value: "monday", label: "Monday" },
    { value: "tuesday", label: "Tuesday" },
    { value: "wednesday", label: "Wednesday" },
    { value: "thursday", label: "Thursday" },
    { value: "friday", label: "Friday" },
    { value: "saturday", label: "Saturday" },
    { value: "sunday", label: "Sunday" },
  ];

  useEffect(() => {
    fetchHours();
  }, []);

  const fetchHours = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/appointment/available-hours/`, {
        params: { include_inactive: "true" },
        headers: { "X-CSRFToken": getCookie("csrftoken") },
        withCredentials: true,
      });
      setHours(res.data);
    } catch (err) {
      console.error("Failed to fetch hours", err);
      alert("Failed to load available hours");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingHour) {
        await axios.put(
          `${API_BASE}/appointment/available-hours/${editingHour.id}/`,
          formData,
          {
            headers: { "X-CSRFToken": getCookie("csrftoken") },
            withCredentials: true,
          }
        );
        alert("Hours updated successfully");
      } else {
        await axios.post(`${API_BASE}/appointment/available-hours/`, formData, {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        });
        alert("Hours added successfully");
      }
      fetchHours();
      setShowAddModal(false);
      setEditingHour(null);
      resetForm();
    } catch (err) {
      console.error("Failed to save hours", err);
      alert("Failed to save hours");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to delete this hour slot?")) return;
    try {
      await axios.delete(`${API_BASE}/appointment/available-hours/${id}/`, {
        headers: { "X-CSRFToken": getCookie("csrftoken") },
        withCredentials: true,
      });
      alert("Hours deleted successfully");
      fetchHours();
    } catch (err) {
      console.error("Failed to delete hours", err);
      alert("Failed to delete hours");
    }
  };

  const handleEdit = (hour) => {
    setEditingHour(hour);
    setFormData({
      day_of_week: hour.day_of_week,
      start_time: hour.start_time.substring(0, 5),
      end_time: hour.end_time.substring(0, 5),
      is_active: hour.is_active,
    });
    setShowAddModal(true);
  };

  const resetForm = () => {
    setFormData({
      day_of_week: "monday",
      start_time: "08:00",
      end_time: "12:00",
      is_active: true,
    });
    setEditingHour(null);
  };

  const handleModalClose = () => {
    setShowAddModal(false);
    setEditingHour(null);
    resetForm();
  };

  const toggleActive = async (hour) => {
    try {
      await axios.patch(
        `${API_BASE}/appointment/available-hours/${hour.id}/`,
        { is_active: !hour.is_active },
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      fetchHours();
    } catch (err) {
      console.error("Failed to toggle active status", err);
      alert("Failed to update status");
    }
  };

  const groupedHours = hours.reduce((acc, hour) => {
    if (!acc[hour.day_of_week]) {
      acc[hour.day_of_week] = [];
    }
    acc[hour.day_of_week].push(hour);
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6">
      <div className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
            Manage Available Hours
          </h1>
          <p className="text-sm text-gray-600 max-w-2xl">
            Configure office hours for appointments
          </p>
        </div>
        <div className="w-full md:w-auto">
          <button
            onClick={() => setShowAddModal(true)}
            className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white px-6 py-2 rounded-lg shadow transition-all duration-200"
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
            Add Hours
          </button>
        </div>
      </div>

      <div className="grid gap-4">
        {dayOptions.map((day) => {
          const dayHours = groupedHours[day.value] || [];
          return (
            <div key={day.value} className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-lg font-semibold mb-4 text-gray-900">
                {day.label}
              </h2>
              {dayHours.length === 0 ? (
                <p className="text-gray-500 text-sm">No hours configured</p>
              ) : (
                <div className="space-y-2">
                  {dayHours.map((hour) => (
                    <div
                      key={hour.id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                    >
                      <div className="flex items-center gap-4">
                        <span className="font-medium text-gray-900">
                          {hour.start_time.substring(0, 5)} -{" "}
                          {hour.end_time.substring(0, 5)}
                        </span>
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium ${
                            hour.is_active
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {hour.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => toggleActive(hour)}
                          className={`px-3 py-1 rounded text-sm ${
                            hour.is_active
                              ? "bg-yellow-100 text-yellow-800 hover:bg-yellow-200"
                              : "bg-green-100 text-green-800 hover:bg-green-200"
                          }`}
                        >
                          {hour.is_active ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          onClick={() => handleEdit(hour)}
                          className="px-3 py-1 bg-blue-100 text-blue-800 rounded text-sm hover:bg-blue-200"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(hour.id)}
                          className="px-3 py-1 bg-red-100 text-red-800 rounded text-sm hover:bg-red-200"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add/Edit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-xl font-semibold text-gray-900">
                {editingHour ? "Edit Hours" : "Add New Hours"}
              </h3>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Day of Week
                </label>
                <select
                  value={formData.day_of_week}
                  onChange={(e) =>
                    setFormData({ ...formData, day_of_week: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                >
                  {dayOptions.map((day) => (
                    <option key={day.value} value={day.value}>
                      {day.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Start Time
                </label>
                <input
                  type="time"
                  value={formData.start_time}
                  onChange={(e) =>
                    setFormData({ ...formData, start_time: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  End Time
                </label>
                <input
                  type="time"
                  value={formData.end_time}
                  onChange={(e) =>
                    setFormData({ ...formData, end_time: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) =>
                    setFormData({ ...formData, is_active: e.target.checked })
                  }
                  className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                />
                <label
                  htmlFor="is_active"
                  className="text-sm font-medium text-gray-700"
                >
                  Active
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 transition-colors"
                >
                  {editingHour ? "Update" : "Add"} Hours
                </button>
                <button
                  type="button"
                  onClick={handleModalClose}
                  className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default ManageHours;
