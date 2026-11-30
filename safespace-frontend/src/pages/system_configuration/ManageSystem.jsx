import { useEffect, useState } from "react";
import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { API_BASE, getCookie } from "../../UserContext.jsx";
import AddImageModal from "../../components/AddImageModal.jsx";
import deleteImg from "../../assets/delete.png";

function ManageSystem() {
  useEffect(() => {
    document.title = "Manage System | SafeSpace";
  }, []);

  const queryClient = useQueryClient();

  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Fetch list of system pictures (v5 object signature)
  const {
    data: pictures = [],
    isLoading: picturesLoading,
    isError: picturesError,
  } = useQuery({
    queryKey: ["system_pictures"],
    queryFn: async () => {
      const res = await axios.get(
        `${API_BASE}/system_configuration/list_system_pictures/`,
        { withCredentials: true }
      );
      return res.data.items || [];
    },
    refetchOnWindowFocus: false,
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (key) => {
      const res = await axios.post(
        `${API_BASE}/system_configuration/delete_system_picture/`,
        { key },
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res.data;
    },
    onSuccess: (data) => {
      if (data && data.success) {
        setSuccess("Deleted successfully.");
        setError(null);
        queryClient.invalidateQueries(["system_pictures"]);
      } else {
        setError(data?.errors ? JSON.stringify(data.errors) : "Delete failed.");
        setSuccess(null);
      }
    },
    onError: (err) => {
      console.error(err);
      setError(
        err.response?.data?.errors
          ? JSON.stringify(err.response.data.errors)
          : "Server error during delete."
      );
      setSuccess(null);
    },
  });

  return (
    <div className="font-poppins text-black">
      <div className="mb-4 mt-6">
        <div className="flex flex-col items-center md:flex-row md:items-center md:justify-between gap-3">
          <div className="text-center md:text-left md:w-2/3">
            <h1 className="text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
              Manage System Images
            </h1>
            <p className="text-sm text-gray-600 max-w-2xl">
              Upload and manage system-wide images used across the user
              dashboard website.
            </p>
          </div>

          <div className="w-full md:w-auto">
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-2 px-4 rounded-xl shadow-lg transition-all duration-200"
            >
              Add Image
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-6">
        {/* Images card - full width */}
        <div className="w-full">
          <div className="bg-white p-4 rounded-lg shadow">
            <h2 className="text-lg font-semibold mb-3">Existing Images</h2>

            {picturesLoading ? (
              <div className="text-sm text-gray-600">Loading images...</div>
            ) : !pictures || pictures.length === 0 ? (
              <div className="text-sm text-gray-600 text-center">
                No images uploaded yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {pictures.map((pic, i) => (
                  <div
                    key={pic.key || i}
                    className="relative rounded overflow-hidden shadow"
                  >
                    <img
                      src={pic.url}
                      alt={`img-${i}`}
                      className="w-full h-40 object-contain bg-gray-100"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const ok = window.confirm(
                          "Delete this image permanently?"
                        );
                        if (!ok) return;
                        if (pic.key) deleteMutation.mutate(pic.key);
                      }}
                      aria-label="Delete image"
                      className="absolute top-2 right-2 bg-red-600 text-white rounded-full w-10 h-10 flex items-center justify-center shadow"
                    >
                      <img src={deleteImg} alt="delete" className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {error && (
              <div className="mt-4 text-sm text-red-600 text-center">
                {error}
              </div>
            )}
            {success && (
              <div className="mt-4 text-sm text-green-600 text-center">
                {success}
              </div>
            )}
          </div>
        </div>
      </div>

      <AddImageModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </div>
  );
}

export default ManageSystem;
