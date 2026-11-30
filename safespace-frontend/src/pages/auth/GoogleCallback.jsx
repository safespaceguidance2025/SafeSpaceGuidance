import { useEffect, useContext, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { UserContext, API_BASE } from "../../UserContext.jsx";

function GoogleCallback() {
  const navigate = useNavigate();
  const { setUser } = useContext(UserContext);
  const [searchParams] = useSearchParams();
  const [shouldFetchUser, setShouldFetchUser] = useState(false);
  const [hasNavigated, setHasNavigated] = useState(false);

  // Handle OAuth callback once
  useEffect(() => {
    const error = searchParams.get("error");
    const success = searchParams.get("success");

    if (error) {
      navigate("/", {
        replace: true,
        state: { error: "Google login failed. Please try again." },
      });
      return;
    }

    if (success === "true" && !shouldFetchUser) {
      setShouldFetchUser(true); // trigger user fetch only once
    } else if (success !== "true") {
      navigate("/", {
        replace: true,
        state: { error: "Google login was not completed successfully." },
      });
    }
  }, [navigate, searchParams, shouldFetchUser]);

  // Fetch current user from API
  const fetchCurrentUser = async () => {
    const res = await axios.get(`${API_BASE}/accounts/current_user/`, {
      withCredentials: true,
    });
    return res.data;
  };

  // React Query to fetch user data
  const {
    data: userData,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["current_user"],
    queryFn: fetchCurrentUser,
    enabled: shouldFetchUser,
    retry: 1,
    refetchOnWindowFocus: false,
    staleTime: 1000 * 60 * 5,
  });

  // Set user context and navigate to dashboard once
  useEffect(() => {
    if (userData && !hasNavigated) {
      setUser(userData);

      // If non-superuser and admission_year not set, force them to set it first
      if (!userData?.is_superuser && (userData?.admission_year === null || userData?.admission_year === undefined)) {
        navigate('/set_admission_year', { replace: true });
      } else {
        const destination = userData?.is_superuser ? '/admin' : '/dashboard';
        navigate(destination, { replace: true });
      }

      setHasNavigated(true);
    }
  }, [userData, navigate, setUser, hasNavigated]);

  // Handle fetch errors
  useEffect(() => {
    if (isError && shouldFetchUser && !hasNavigated) {
      navigate("/", {
        replace: true,
        state: { error: "Failed to complete Google login. Please try again." },
      });
      setHasNavigated(true);
    }
  }, [isError, shouldFetchUser, navigate, hasNavigated]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
        <p className="mt-4 text-gray-600">
          {isLoading
            ? "Getting your account details..."
            : "Completing Google sign-in..."}
        </p>
      </div>
    </div>
  );
}

export default GoogleCallback;
