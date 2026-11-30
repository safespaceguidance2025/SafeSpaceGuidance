import { useEffect, useState, useContext, useRef } from "react";
import UserContext, { getCookie, API_BASE } from "../../UserContext.jsx";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import axios from "axios";
import defaultProfileImg from "../../assets/user.png";

function Profile() {
  const { user, setUser } = useContext(UserContext);
  const queryClient = useQueryClient();

  useEffect(() => {
    document.title = "Profile | SafeSpace";
  }, []);

  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState(null);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState({
    first_name: user?.first_name || "",
    middle_name: user?.middle_name || "",
    last_name: user?.last_name || "",
    dob: user?.dob || "",
    sex: user?.sex || "",
    phone: user?.phone || "",
    password: "",
    confirm_password: "",
  });

  const mutation = useMutation({
    mutationFn: async () => {
      if (selectedFile) {
        const fd = new FormData();
        fd.append(
          "first_name",
          formData.first_name === null ? "" : formData.first_name
        );
        fd.append(
          "middle_name",
          formData.middle_name === null ? "" : formData.middle_name
        );
        fd.append(
          "last_name",
          formData.last_name === null ? "" : formData.last_name
        );
        fd.append("dob", formData.dob === null ? "" : formData.dob);
        fd.append("sex", formData.sex === null ? "" : formData.sex);
        fd.append("phone", formData.phone === null ? "" : formData.phone);
        if (formData.password && formData.password.trim() !== "") {
          fd.append("password", formData.password.trim());
        }
        fd.append("profile_img", selectedFile);

        return axios.patch(`${API_BASE}/accounts/update_user_details/`, fd, {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        });
      }

      // simple JSON payload
      const payload = {
        first_name:
          formData.first_name?.trim() === ""
            ? null
            : formData.first_name.trim(),
        middle_name:
          formData.middle_name?.trim() === ""
            ? null
            : formData.middle_name.trim(),
        last_name:
          formData.last_name?.trim() === "" ? null : formData.last_name.trim(),
        dob: formData.dob?.trim() === "" ? null : formData.dob,
        sex: formData.sex?.trim() === "" ? null : formData.sex,
        phone: formData.phone?.trim() === "" ? null : formData.phone.trim(),
        password:
          formData.password && formData.password.trim() !== ""
            ? formData.password.trim()
            : null,
      };

      return axios.patch(`${API_BASE}/accounts/update_user_details/`, payload, {
        headers: { "X-CSRFToken": getCookie("csrftoken") },
        withCredentials: true,
      });
    },
    onSuccess: async (res) => {
      if (res?.data && res.data.success) {
        try {
          // refetch current_user and sync cache
          await queryClient.refetchQueries({
            queryKey: ["current_user"],
            exact: true,
          });
          const updated = queryClient.getQueryData(["current_user"]);

          if (selectedFile && updated && updated.profile_img) {
            const sep = updated.profile_img.includes("?") ? "&" : "?";
            updated.profile_img = `${updated.profile_img}${sep}t=${Date.now()}`;
            setUser(updated);
            queryClient.setQueryData(["current_user"], updated);
          } else if (updated) {
            setUser(updated);
          }

          if (previewUrl) {
            try {
              URL.revokeObjectURL(previewUrl);
            } catch (e) {}
          }
          setPreviewUrl(null);
          setSelectedFile(null);
        } catch (e) {
          setError("Failed to refresh current_user after update");
        }

        // clear password fields after successful update
        setFormData((s) => ({ ...s, password: "", confirm_password: "" }));
        setShowPassword(false);
        setShowConfirmPassword(false);

        setSuccess("Profile updated successfully.");
        setError(null);
        setIsEditing(false);
      } else {
        setError("Failed to update profile. Please try again.");
      }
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
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Server error. Please try again.");
      }
    },
    onSettled: () => {
      setLoading(false);
    },
  });

  // Keep form in sync if user changes (e.g., after refresh)
  useEffect(() => {
    setFormData({
      first_name: user?.first_name || "",
      middle_name: user?.middle_name || "",
      last_name: user?.last_name || "",
      dob: user?.dob || "",
      sex: user?.sex || "",
      phone: user?.phone || "",
      password: "",
      confirm_password: "",
    });
    // Reset file/preview when user object changes
    setSelectedFile(null);
    setPreviewUrl(null);
  }, [user]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((s) => ({ ...s, [name]: value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) {
      const maxSize = 5 * 1024 * 1024; // 5MB
      if (!file.type || !file.type.startsWith("image/")) {
        setError("Please select a valid image file (png, jpeg, webp, gif).");
        setSelectedFile(null);
        setPreviewUrl(null);
        return;
      }
      if (file.size > maxSize) {
        setError("Image is too large. Maximum size is 5MB.");
        setSelectedFile(null);
        setPreviewUrl(null);
        return;
      }

      setError(null);
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setSelectedFile(null);
      setPreviewUrl(null);
    }
  };

  // cleanup object URL previews when changed/unmounted
  useEffect(() => {
    return () => {
      if (previewUrl) {
        try {
          URL.revokeObjectURL(previewUrl);
        } catch (e) {
          // ignore
        }
      }
    };
  }, [previewUrl]);

  const handleCancel = () => {
    setFormData({
      first_name: user?.first_name || "",
      middle_name: user?.middle_name || "",
      last_name: user?.last_name || "",
      dob: user?.dob || "",
      sex: user?.sex || "",
      phone: user?.phone || "",
      password: "",
      confirm_password: "",
    });
    setIsEditing(false);
    setSuccess(null);
    setError(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setSelectedFile(null);
    setPreviewUrl(null);
  };

  const handleSave = async () => {
    setLoading(true);
    setSuccess(null);
    setError(null);

    // Convert empty strings to null (user requested to keep null if left blank)
    const payload = {
      first_name:
        formData.first_name?.trim() === "" ? null : formData.first_name.trim(),
      middle_name:
        formData.middle_name?.trim() === ""
          ? null
          : formData.middle_name.trim(),
      last_name:
        formData.last_name?.trim() === "" ? null : formData.last_name.trim(),
      dob: formData.dob?.trim() === "" ? null : formData.dob,
      sex: formData.sex?.trim() === "" ? null : formData.sex,
      phone: formData.phone?.trim() === "" ? null : formData.phone.trim(),
      // include password only if provided (user chose to change password)
      password:
        formData.password && formData.password.trim() !== ""
          ? formData.password.trim()
          : null,
    };

    // If user provided a password, ensure confirm matches
    if (
      payload.password !== null &&
      formData.confirm_password !== formData.password
    ) {
      setError("Password and Confirm Password do not match.");
      setLoading(false);
      return;
    }

    // Use react-query mutation to perform the update
    setLoading(true);
    setSuccess(null);
    setError(null);
    mutation.mutate();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 px-4 py-8 sm:px-6 lg:px-8 font-['Poppins']">
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl p-6 sm:p-8 md:p-10 border border-green-100">
        <div className="text-center mb-4">
          <h2 className="text-2xl font-semibold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
            Your Profile
          </h2>
          <p className="text-sm text-gray-600">
            View and update your information
          </p>
        </div>

        <div className="p-2 sm:p-6">
          <div className="mb-6 space-y-3">
            {success && (
              <div className="p-3 rounded bg-green-50 text-green-700">
                {success}
              </div>
            )}
            {error && (
              <div className="p-3 rounded bg-red-50 text-red-700">{error}</div>
            )}
          </div>

          <div className="flex flex-col items-center mb-6">
            <div className="relative">
              <div className="w-28 h-28 rounded-full border-2 border-green-400 overflow-hidden shadow-sm bg-white">
                <img
                  src={previewUrl || user?.profile_img || defaultProfileImg}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              </div>

              {isEditing && (
                <button
                  type="button"
                  onClick={() =>
                    fileInputRef.current && fileInputRef.current.click()
                  }
                  className="absolute -bottom-0 -right-0 transform translate-x-1/3 translate-y-1/3 bg-white p-1.5 rounded-full border border-green-200 shadow hover:bg-green-50 transition-colors"
                  aria-label="Change profile image"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4 text-green-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15.232 5.232l3.536 3.536M9 11l6 6 6-6-6-6-6 6z"
                    />
                  </svg>
                </button>
              )}
            </div>

            {isEditing && (
              <div className="mt-3 text-sm text-gray-600 flex flex-col items-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                  aria-label="Upload profile image"
                />

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      fileInputRef.current && fileInputRef.current.click()
                    }
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-green-500 to-emerald-500 text-white text-xs font-medium py-2 px-4 shadow-sm hover:from-green-600 hover:to-emerald-600 transition"
                  >
                    Choose file
                  </button>
                  <span className="text-xs text-gray-600">
                    {selectedFile ? selectedFile.name : "No file chosen"}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-green-700 mb-1">
                First name
              </label>
              <input
                name="first_name"
                value={formData.first_name}
                onChange={handleChange}
                placeholder={user?.first_name ? "" : "Not Provided"}
                readOnly={!isEditing}
                className={`w-full h-12 border-2 rounded-xl pl-4 pr-4 text-sm text-gray-900 transition ${
                  isEditing
                    ? "border-green-300 focus:ring-2 focus:ring-green-400 focus:border-green-400"
                    : "border-green-100 bg-green-50"
                }`}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-green-700 mb-1">
                Middle name
              </label>
              <input
                name="middle_name"
                value={formData.middle_name}
                onChange={handleChange}
                placeholder={user?.middle_name ? "" : "Not Provided"}
                readOnly={!isEditing}
                className={`w-full h-12 border-2 rounded-xl pl-4 pr-4 text-sm text-gray-900 transition ${
                  isEditing
                    ? "border-green-300 focus:ring-2 focus:ring-green-400 focus:border-green-400"
                    : "border-green-100 bg-green-50"
                }`}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-green-700 mb-1">
                Last name
              </label>
              <input
                name="last_name"
                value={formData.last_name}
                onChange={handleChange}
                placeholder={user?.last_name ? "" : "Not Provided"}
                readOnly={!isEditing}
                className={`w-full h-12 border-2 rounded-xl pl-4 pr-4 text-sm text-gray-900 transition ${
                  isEditing
                    ? "border-green-300 focus:ring-2 focus:ring-green-400 focus:border-green-400"
                    : "border-green-100 bg-green-50"
                }`}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-green-700 mb-1">
                Date of birth
              </label>
              <input
                type="date"
                name="dob"
                value={formData.dob || ""}
                onChange={handleChange}
                placeholder={user?.dob ? "" : "Not Provided"}
                readOnly={!isEditing}
                className={`w-full h-12 border-2 rounded-xl pl-4 pr-4 text-sm text-gray-900 transition ${
                  isEditing
                    ? "border-green-300 focus:ring-2 focus:ring-green-400 focus:border-green-400"
                    : "bg-green-50"
                }`}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-green-700 mb-1">
                Sex
              </label>
              <select
                name="sex"
                value={formData.sex || ""}
                onChange={handleChange}
                disabled={!isEditing}
                className={`w-full h-12 border-2 rounded-xl pl-4 pr-4 text-sm text-gray-900 transition ${
                  isEditing
                    ? "border-green-300 focus:ring-2 focus:ring-green-400 focus:border-green-400"
                    : "border-green-100 bg-green-50"
                }`}
              >
                <option value="">Not Provided</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-green-700 mb-1">
                Phone
              </label>
              <input
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder={user?.phone ? "" : "Not Provided"}
                readOnly={!isEditing}
                className={`w-full h-12 border-2 rounded-xl pl-4 pr-4 text-sm text-gray-900 transition ${
                  isEditing
                    ? "border-green-300 focus:ring-2 focus:ring-green-400 focus:border-green-400"
                    : "border-green-100 bg-green-50"
                }`}
              />
            </div>

            {/* Password fields shown only during edit */}
            {isEditing && (
              <>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder={"Leave blank to keep current"}
                      className={`w-full h-12 border-2 rounded-xl pl-4 pr-12 text-sm text-gray-900 transition ${"border-green-200 focus:ring-2 focus:ring-green-400 focus:border-green-400"}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 hover:bg-green-50 rounded transition"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          className="w-5 h-5 text-green-600"
                        >
                          <path
                            d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <circle
                            cx="12"
                            cy="12"
                            r="3"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          className="w-5 h-5 text-green-600"
                        >
                          <path
                            d="M3 3l18 18"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <path
                            d="M9.88 9.88A3 3 0 0114.12 14.12"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <path
                            d="M1.94 12.09a16.8 16.8 0 011.77-2.47C6.2 5.92 9.88 4 12 4c2.12 0 5.8 1.92 8.29 5.62.63.93 1.09 1.84 1.5 2.45"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      name="confirm_password"
                      value={formData.confirm_password}
                      onChange={handleChange}
                      placeholder={"Confirm new password"}
                      className={`w-full h-12 border-2 rounded-xl pl-4 pr-12 text-sm text-gray-900 transition ${"border-green-200 focus:ring-2 focus:ring-green-400 focus:border-green-400"}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((s) => !s)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 hover:bg-green-50 rounded transition"
                      aria-label={
                        showConfirmPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showConfirmPassword ? (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          className="w-5 h-5 text-green-600"
                        >
                          <path
                            d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <circle
                            cx="12"
                            cy="12"
                            r="3"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          className="w-5 h-5 text-green-600"
                        >
                          <path
                            d="M3 3l18 18"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <path
                            d="M9.88 9.88A3 3 0 0114.12 14.12"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <path
                            d="M1.94 12.09a16.8 16.8 0 011.77-2.47C6.2 5.92 9.88 4 12 4c2.12 0 5.8 1.92 8.29 5.62.63.93 1.09 1.84 1.5 2.45"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="mt-6 flex flex-col sm:flex-row items-center gap-3">
            {!isEditing ? (
              <button
                onClick={() => {
                  setIsEditing(true);
                  setError("");
                  setSuccess("");
                }}
                className="w-full sm:w-auto inline-flex justify-center items-center gap-2 rounded-xl bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-3 px-6 shadow-lg transition"
              >
                Edit Profile
              </button>
            ) : (
              <>
                <button
                  onClick={handleSave}
                  disabled={loading}
                  className="w-full sm:w-auto inline-flex justify-center items-center gap-2 rounded-xl bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-3 px-6 shadow-lg transition"
                >
                  {loading ? "Saving..." : "Save Changes"}
                </button>
                <button
                  onClick={handleCancel}
                  className="w-full sm:w-auto inline-flex justify-center items-center gap-2 rounded-xl border border-green-200 text-gray-700 py-3 px-6 hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Profile;
