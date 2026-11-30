import { createContext } from "react";
import axios from "axios";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export const AdminContext = createContext();
export const API_BASE = import.meta.env.VITE_API_BASE_URL;

export function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(";").shift();
  return "";
}

// AdminProvider wraps your app and provides user state and actions
export const AdminProvider = ({ children }) => {
  const queryClient = useQueryClient();

  const fetchCurrentUser = async () => {
    try {
      const res = await axios.get(
        `${API_BASE}/visitor_logbook/current_admin/`,
        {
          withCredentials: true,
        }
      );
      return res.data;
    } catch (err) {
      return null;
    }
  };

  // useQuery to fetch current user and keep it cached/updated by react-query
  const { data: user = null, isLoading: loading } = useQuery({
    queryKey: ["current_admin"],
    queryFn: fetchCurrentUser,
    refetchOnWindowFocus: true,
    staleTime: 1000 * 60 * 5,
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      const res = await axios.post(
        `${API_BASE}/visitor_logbook/logout_view/`,
        {},
        {
          headers: { "X-CSRFToken": getCookie("csrftoken") },
          withCredentials: true,
        }
      );
      return res;
    },
    onSuccess: () => {
      queryClient.setQueryData(["current_admin"], null);
    },
    onError: (res) => {
      console.error("Logout error:", res);
      queryClient.setQueryData(["current_admin"], null);
    },
  });

  // Helper to set user into the react-query cache (mirrors previous setUser behavior)
  const setUser = (u) => queryClient.setQueryData(["current_admin"], u);

  // Expose logout as an async function that components can await
  const logout = () => logoutMutation.mutateAsync();

  return (
    <AdminContext.Provider value={{ user, setUser, loading, logout }}>
      {children}
    </AdminContext.Provider>
  );
};

export default AdminProvider;
