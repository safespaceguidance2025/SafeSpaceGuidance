import { useEffect, useState } from "react";
import axios from "axios";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { API_BASE, getCookie } from "../UserContext.jsx";

function AddImageModal({ isOpen, onClose }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isOpen) {
      setFile(null);
      setPreview(null);
      setError("");
      setSuccess("");
      setLoading(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const uploadMutation = useMutation({
    mutationFn: async (formData) => {
      const res = await axios.post(
        `${API_BASE}/system_configuration/upload_system_picture/`,
        formData,
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res.data;
    },
    onSuccess: (data) => {
      setLoading(false);
      if (data && data.success) {
        setSuccess("Uploaded successfully.");
        setError("");
        setFile(null);
        setPreview(null);
        queryClient.invalidateQueries(["system_pictures"]);
      } else {
        setError(data?.errors ? JSON.stringify(data.errors) : "Upload failed.");
        setSuccess("");
      }
    },
    onError: (err) => {
      setLoading(false);
      setError(
        err.response?.data?.errors
          ? JSON.stringify(err.response.data.errors)
          : "Server error during upload."
      );
      setSuccess("");
    },
  });

  const onChange = (e) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
    setError("");
    setSuccess("");
    if (f) setPreview(URL.createObjectURL(f));
    else setPreview(null);
  };

  const submit = (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!file) return setError("Please select an image.");
    if (!file.type || !file.type.startsWith("image/"))
      return setError("Only images allowed.");
    const MAX = 5 * 1024 * 1024;
    if (file.size > MAX) return setError("Image too large (max 5 MB).");

    const fd = new FormData();
    fd.append("file", file);
    setLoading(true);
    uploadMutation.mutate(fd);
  };

  if (!isOpen) return null;

  return (
    <div
      id="add-image-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl p-8 border border-green-100 max-h-[90vh] overflow-y-auto text-sm">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close add image modal"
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
          <h2 className="text-center text-xl sm:text-2xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
            Add Image
          </h2>
          <p className="text-center text-sm text-gray-600 max-w-2xl">
            Upload an image to be used across the user dashboard website.
          </p>
        </div>

        <form onSubmit={submit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-green-700 mb-2">
              Choose Image
            </label>
            <input
              id="add-image-input"
              type="file"
              accept="image/*"
              onChange={onChange}
              className="hidden"
            />
            <label
              htmlFor="add-image-input"
              className="w-full block border-2 border-dashed border-green-200 rounded-lg p-3 text-sm text-gray-600 text-center cursor-pointer hover:border-green-300"
            >
              Click to choose a file or drag it here
            </label>
          </div>

          {preview && (
            <div className="mb-2">
              <img
                src={preview}
                alt="preview"
                className="w-40 h-40 object-cover rounded"
              />
            </div>
          )}

          {error && (
            <div className="text-red-600 text-sm text-center bg-red-50 p-3 rounded-lg">
              {error}
            </div>
          )}
          {success && (
            <div className="text-green-700 text-sm text-center bg-green-50 p-3 rounded-lg">
              {success}
            </div>
          )}

          <div className="pt-2 border-t border-green-100 mt-4">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-3 rounded-xl shadow-lg"
            >
              {loading ? "Uploading..." : "Upload Image"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddImageModal;
