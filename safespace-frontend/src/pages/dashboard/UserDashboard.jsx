import { Navigate, Link } from "react-router-dom";
import { useEffect, useContext, useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { UserContext, API_BASE } from "../../UserContext.jsx";
import axios from "axios";
import appointIcon from "../../assets/appointIcon.png";
import addUserIcon from "../../assets/add-user.png";
import heartIcon from "../../assets/heart.png";
import safeIcon from "../../assets/safe.png";

import logoImg from "../../assets/logo.png";

function CarouselCard({ images = [] }) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef(null);

  const prev = () => setIndex((i) => (i - 1 + images.length) % images.length);
  const next = () => setIndex((i) => (i + 1) % images.length);

  if (!images || images.length === 0) return null;

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current == null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX.current - touchEndX;
    const threshold = 40; // px
    if (diff > threshold) {
      next();
    } else if (diff < -threshold) {
      prev();
    }
    touchStartX.current = null;
  };

  return (
    <div
      className="relative"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Card container - use group to enable hover-revealed controls */}
      <div className="relative group rounded-2xl bg-white p-0 md:p-0 shadow-lg border border-green-100 transition-transform duration-200 ease-out hover:scale-[1.01] hover:shadow-xl">
        <div className="w-full h-64 md:h-80">
          <div className="rounded-2xl overflow-hidden w-full h-full">
            <img
              src={images[index]}
              alt={`slide-${index}`}
              className="w-full h-full object-contain block"
            />
          </div>
        </div>

        {/* Dots */}
        <div className="mt-4 flex items-center justify-center gap-3">
          {images.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              className={`w-2 h-2 rounded-full ${
                i === index ? "bg-green-600" : "bg-green-200"
              }`}
              aria-label={`Go to slide ${i + 1}`}
            />
          ))}
        </div>

        {/* Decorative buttons (reveal on hover for md+) */}
        <button className="absolute -top-4 -right-4 md:flex items-center justify-center w-12 h-12 bg-white rounded-full shadow-md border border-green-100 z-10 transition-transform hover:scale-105">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-6 w-6 text-green-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4l3 3"
            />
          </svg>
        </button>

        <button className="absolute -left-4 -bottom-4 md:flex items-center justify-center w-12 h-12 bg-white rounded-full shadow-md border border-green-100 z-10 transition-transform hover:scale-105">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-6 w-6 text-indigo-600"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5.121 17.804A9 9 0 0118.879 17.804M12 12a4 4 0 100-8 4 4 0 000 8z"
            />
          </svg>
        </button>

        {/* Prev/Next buttons (show on hover for md+, remain visible on small screens) */}
        <button
          onClick={prev}
          className="absolute left-2 top-1/2 -translate-y-1/2 bg-white w-10 h-10 rounded-full shadow-md border border-green-100 flex items-center justify-center hover:bg-green-50"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5 text-green-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>

        <button
          onClick={next}
          className="absolute right-2 top-1/2 -translate-y-1/2 bg-white w-10 h-10 rounded-full shadow-md border border-green-100 flex items-center justify-center hover:bg-green-50"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5 text-green-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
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
    </div>
  );
}

function UserDashboard() {
  const { user } = useContext(UserContext);

  useEffect(() => {
    document.title = "Dashboard | SafeSpace";
  }, []);

  if (!user) return <Navigate to="/" replace />;

  const fetchUsers = async () => {
    const res = await axios.get(`${API_BASE}/accounts/get_user_count/`, {
      withCredentials: true,
    });
    return res.data.visitors || [];
  };

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ["user"],
    queryFn: fetchUsers,
    refetchInterval: 1000 * 30,
    staleTime: 1000 * 20,
  });

  const UserCount = Array.isArray(users) ? users.length : 0;

  const {
    data: accessInfo,
    isLoading: accessLoading,
    isError: accessError,
  } = useQuery({
    queryKey: ["access_year"],
    queryFn: async () => {
      const res = await axios.get(
        `${API_BASE}/accounts/calculate_access_year/`,
        {
          withCredentials: true,
        }
      );
      return res.data;
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 5,
  });

  // Fetch all-time completed sessions statistics
  const { data: completedStats = { completed_sessions: 0 } } = useQuery({
    queryKey: ["completed-stats"],
    queryFn: async () => {
      const res = await axios.get(`${API_BASE}/appointment/walkin/all_completed_stats/`, {
        withCredentials: true,
      });
      console.log('Completed stats response:', res.data);
      return res.data;
    },
    enabled: !!user,
    onError: (error) => {
      console.error('Error fetching completed stats:', error);
    },
  });

  // Fetch system pictures for the carousel
  const { data: systemPictures = [], isLoading: systemPicturesLoading } =
    useQuery({
      queryKey: ["system_pictures"],
      queryFn: async () => {
        const res = await axios.get(
          `${API_BASE}/system_configuration/list_system_pictures/`,
          {
            withCredentials: true,
          }
        );
        return res.data.items || [];
      },
      refetchOnWindowFocus: false,
    });

  const carouselImages =
    systemPictures && systemPictures.length > 0
      ? systemPictures.map((p) => p.url).filter(Boolean)
      : [logoImg];

  return (
    <>
      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-6 md:px-10 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          {/* Left column */}
          <div className="space-y-6">
            <h1 className="text-4xl md:text-6xl font-extrabold leading-tight text-gray-900">
              A Safe Space for
              <span className="block text-transparent bg-clip-text bg-gradient-to-r from-green-600 to-emerald-500 mt-2">
                Student Growth
              </span>
            </h1>

            <p className="text-lg text-gray-600 max-w-xl">
              Welcome to SafeSpace – where every student can find support,
              guidance, and a path to wellness. Our caring counselors are here
              to help you navigate academic, personal, and emotional challenges.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                to="/appointment"
                className="inline-flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white font-semibold py-3 px-5 rounded-full shadow-md transition"
                aria-label="Book appointment"
              >
                Book Appointment
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 8l4 4m0 0l-4 4m4-4H3"
                  />
                </svg>
              </Link>
            </div>
          </div>

          {/* Right column */}
          <div className="relative">
            <CarouselCard images={carouselImages} />
          </div>
        </div>
      </div>

      {/* Access Year / Account status - show above Stats Section */}
      <div className="max-w-7xl mx-auto px-6 md:px-10 py-6">
        {accessLoading ? (
          <div className="bg-white border border-gray-100 rounded-xl p-4 text-gray-600">
            Checking access status...
          </div>
        ) : accessError ? (
          <div className="bg-red-50 border border-red-100 rounded-xl p-4 text-red-700">
            Unable to load access information.
          </div>
        ) : (
          accessInfo &&
          accessInfo.success && (
            <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-xl p-4 flex items-center gap-4">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6 text-yellow-600"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M12 20c4.418 0 8-3.582 8-8s-3.582-8-8-8-8 3.582-8 8 3.582 8 8 8z"
                />
              </svg>
              <div>
                <div className="font-semibold text-gray-800">
                  {accessInfo.message}
                </div>
                <div className="text-sm text-gray-700 mt-1">
                  Remaining access years:{" "}
                  <span className="font-bold text-green-600">
                    {accessInfo.access_year}
                  </span>
                </div>
              </div>
            </div>
          )
        )}
      </div>

      {/* Stats Section*/}
      <div
        className="mt-8 md:mt-12 relative left-1/2 right-1/2 w-screen transform -translate-x-1/2 bg-white shadow-md border-t border-b border-gray-100"
        style={{ backgroundColor: "#ffffff" }}
      >
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-12 md:py-16">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center items-center">
            <div className="space-y-3">
              <div className="text-3xl md:text-4xl font-extrabold text-green-600">
                {UserCount}+
              </div>
              <div className="text-base md:text-lg text-gray-700">
                Students Supported
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-3xl md:text-4xl font-extrabold text-green-600">
                {completedStats.completed_sessions}+
              </div>
              <div className="text-base md:text-lg text-gray-700">
                Completed Sessions
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-3xl md:text-4xl font-extrabold text-green-600">
                8 AM – 8 PM{" "}
              </div>
              <div className="text-base md:text-lg text-gray-700">
                Guidance Support Hours
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-3xl md:text-4xl font-extrabold text-green-600">
                100%
              </div>
              <div className="text-base md:text-lg text-gray-700">
                Confidential
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Support / Features Section */}
      <div className="mt-8 py-16">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <h2 className="text-3xl md:text-4xl font-extrabold text-center text-gray-900">
            How We Support You
          </h2>
          <p className="mt-3 text-center text-gray-600 max-w-2xl mx-auto text-base md:text-lg">
            From one-on-one counseling to crisis intervention, we're here with
            comprehensive support services.
          </p>

          <div className="mt-10 grid gap-8 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {/* Card 1 */}
            <div className="bg-white rounded-xl p-6 shadow-md flex flex-col h-full">
              <div className="flex justify-center mb-4">
                <img
                  src={appointIcon}
                  alt="appointments"
                  className="w-10 h-10 object-contain"
                />
              </div>
              <h3 className="font-semibold text-lg text-black">
                Book Appointments
              </h3>
              <p className="text-sm md:text-base text-gray-600 mt-2">
                Schedule counseling sessions that fit your schedule. No long
                waiting times.
              </p>

              <div className="mt-4 mt-auto">
                <Link
                  to="/appointment"
                  className="inline-flex items-center gap-2 border border-green-300 text-green-700 px-3 py-2 rounded-md text-sm hover:bg-green-50"
                >
                  Get Started
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 8l4 4m0 0l-4 4m4-4H3"
                    />
                  </svg>
                </Link>
              </div>
            </div>

            {/* Card 2 */}
            <div className="bg-white rounded-xl p-6 shadow-md flex flex-col h-full">
              <div className="flex justify-center mb-4">
                <img
                  src={addUserIcon}
                  alt="quick sign-in"
                  className="w-10 h-10 object-contain"
                />
              </div>
              <h3 className="font-semibold text-lg text-black">
                Quick Log for a Visit
              </h3>
              <p className="text-sm md:text-base text-gray-600 mt-2">
                Drop in for support Available even during evening guidance hours
              </p>
            </div>

            {/* Card 3 */}
            <div className="bg-white rounded-xl p-6 shadow-md flex flex-col h-full">
              <div className="flex justify-center mb-4">
                <img
                  src={heartIcon}
                  alt="wellness"
                  className="w-10 h-10 object-contain"
                />
              </div>
              <h3 className="font-semibold text-lg text-black">
                Wellness Support
              </h3>
              <p className="text-sm md:text-base text-gray-600 mt-2">
                Comprehensive mental health and wellness resources for every
                student.
              </p>
              <div className="mt-auto" />
            </div>

            {/* Card 4 */}
            <div className="bg-white rounded-xl p-6 shadow-md flex flex-col h-full">
              <div className="flex justify-center mb-4">
                <img
                  src={safeIcon}
                  alt="confidential"
                  className="w-10 h-10 object-contain"
                />
              </div>
              <h3 className="font-semibold text-lg text-black">
                Safe & Confidential
              </h3>
              <p className="text-sm md:text-base text-gray-600 mt-2">
                Your privacy matters. All sessions are completely confidential.
              </p>
              <div className="mt-auto" />
            </div>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="relative left-1/2 right-1/2 w-screen transform -translate-x-1/2 -mb-8 md:-mb-12 lg:-mb-16">
        <div className="w-full bg-gradient-to-r from-green-500 to-emerald-500 py-16 md:py-20 lg:py-24">
          <div className="max-w-7xl mx-auto px-6 md:px-10 text-center">
            <h2 className="text-3xl md:text-4xl font-extrabold text-white">
              Ready to Take the First Step?
            </h2>
            <p className="mt-3 text-white/90 max-w-2xl mx-auto text-base md:text-lg">
              Remember, seeking help is a sign of strength, not weakness. Our
              compassionate team is ready to support you on your journey.
            </p>

            <div className="mt-8 flex items-center justify-center gap-6">
              <Link
                to="/appointment"
                className="bg-white text-green-600 px-8 py-3 rounded-full font-semibold shadow hover:opacity-95"
              >
                Schedule Now
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default UserDashboard;
