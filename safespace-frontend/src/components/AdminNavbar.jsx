import { NavLink, useNavigate, Link } from "react-router-dom";
import { useContext, useMemo, useState } from "react";
import UserContext from "../UserContext.jsx";
import logo from "../assets/logo.png";
import userImg from "../assets/user.png";
import homeIcon from "../assets/home.png";
import appointmentIcon from "../assets/appointment.png";
import sessionIcon from "../assets/history.png";
import systemIcon from "../assets/system.png";
import evalIcon from "../assets/good-feedback.png";

function AdminNavbar() {
  const navigate = useNavigate();
  const { user, logout } = useContext(UserContext);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openParent, setOpenParent] = useState(null);

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.error("Logout failed:", err);
    } finally {
      navigate("/", { replace: true, state: { loggedOut: true } });
    }
  };

  const mainNav = useMemo(
    () => [
      { name: "Home", href: "/admin", icon: homeIcon },
      {
        name: "Appointments",
        href: "/admin_appointment",
        icon: appointmentIcon,
      },
      { name: "Logbook", href: "/admin_session_logs", icon: sessionIcon },
      { name: "Evaluation", href: "/admin_evaluation", icon: evalIcon },
      {
        name: "System Config",
        icon: systemIcon,
        children: [
          { name: "Manage Images", href: "/manage_system" },
          { name: "Manage Staff", href: "/manage_staff" },
          { name: "Manage Hours", href: "/manage_hours" },
          { name: "Manage Users", href: "/manage_user" },
        ],
      },
    ],
    []
  );

  return (
    <>
      {/* Header */}
      <header className="fixed top-0 inset-x-0 z-50 bg-white border-b border-green-200 shadow-sm text-black font-['Poppins']">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-20 items-center justify-between gap-4">
            {/* Hamburger */}
            <button
              className="lg:hidden p-2 rounded-lg hover:bg-green-50 text-green-600 transition-colors"
              onClick={() => setSidebarOpen(true)}
            >
              <svg
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>

            {/* Brand – mobile left margin (use sidebar on tablets) */}
            <div className="flex items-center gap-3 lg:ml-0 ml-2">
              <div className="h-12 w-12 rounded-full border-4 border-green-400 overflow-hidden bg-white flex items-center justify-center">
                <img
                  src={logo}
                  alt="App logo"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="leading-tight">
                <div className="text-xl font-semibold tracking-tight bg-gradient-to-r from-green-600 to-emerald-600 text-transparent bg-clip-text">
                  SafeSpace
                </div>
                <div className="text-xs text-gray-600 font-normal">
                  Student Wellness Center
                </div>
              </div>
            </div>

            {/* Desktop Nav (show only on lg+) */}
            <nav className="hidden lg:flex items-center gap-1 lg:gap-2 xl:gap-3">
              {mainNav.map((item) =>
                item.children ? (
                  <div key={item.name} className="relative group">
                    <button
                      type="button"
                      className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm transition-all duration-200 text-gray-700 hover:text-green-700 hover:bg-green-50 font-normal h-10"
                      aria-haspopup="true"
                      aria-expanded="false"
                    >
                      <img
                        src={item.icon}
                        alt=""
                        className="h-4 w-4 flex-shrink-0"
                      />
                      <span className="whitespace-nowrap">{item.name}</span>
                      <svg
                        className="w-3.5 h-3.5 text-gray-500 flex-shrink-0"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </button>

                    <div className="absolute left-0 top-full -mt-1 w-48 bg-white rounded-lg shadow-lg border border-green-100 hidden group-hover:block z-50">
                      <nav className="flex flex-col p-2">
                        {item.children.map((c) => (
                          <NavLink
                            key={c.name}
                            to={c.href}
                            className={({ isActive }) =>
                              `px-3 py-2 rounded-md text-sm transition-colors ${
                                isActive
                                  ? "bg-green-50 text-green-700 font-semibold"
                                  : "text-gray-700 hover:bg-green-50 hover:text-green-700"
                              }`
                            }
                          >
                            {c.name}
                          </NavLink>
                        ))}
                      </nav>
                    </div>
                  </div>
                ) : (
                  <NavLink
                    key={item.name}
                    to={item.href}
                    className={({ isActive }) =>
                      `flex items-center gap-1.5 rounded-full px-3 py-2 text-sm transition-all duration-200 h-10 ${
                        isActive
                          ? "text-green-700 bg-green-100 font-semibold"
                          : "text-gray-700 hover:text-green-700 hover:bg-green-50 font-normal"
                      }`
                    }
                  >
                    <img
                      src={item.icon}
                      alt=""
                      className="h-4 w-4 flex-shrink-0"
                    />
                    <span className="whitespace-nowrap">{item.name}</span>
                  </NavLink>
                )
              )}
            </nav>

            {/* Right side */}
            <div className="flex items-center gap-4">
              <span className="hidden lg:block text-sm font-normal text-gray-700">
                Hello,{" "}
                {user?.first_name || user?.last_name
                  ? `${user.first_name || ""} ${user.last_name || ""}`.trim()
                  : "Admin"}
              </span>
              <div className="dropdown dropdown-end">
                <button
                  tabIndex={0}
                  type="button"
                  className="p-1 rounded-full hover:bg-green-50 transition-colors"
                  aria-label="Open profile menu"
                >
                  <div className="w-10 h-10 rounded-full border-2 border-green-400 overflow-hidden">
                    <img
                      alt={
                        user
                          ? `${user.first_name || ""} ${
                              user.last_name || ""
                            }`.trim() || "User avatar"
                          : "User avatar"
                      }
                      src={user?.profile_img || userImg}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </button>
                <ul
                  tabIndex={-1}
                  className="menu menu-sm dropdown-content bg-white text-gray-700 rounded-xl z-10 mt-3 w-52 p-2 shadow-lg border border-green-100"
                >
                  <li>
                    <Link
                      to="/admin_profile"
                      className="justify-between font-normal hover:bg-green-50 hover:text-green-700 rounded-lg transition-colors"
                    >
                      Profile
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/admin_settings"
                      className="font-normal hover:bg-green-50 hover:text-green-700 rounded-lg transition-colors"
                    >
                      Privacy & Website Info
                    </Link>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="font-normal hover:bg-red-50 hover:text-red-600 rounded-lg transition-colors"
                    >
                      Logout
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div
        className={`lg:hidden fixed inset-0 z-40 transition-opacity ${
          sidebarOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside
        className={`fixed top-0 left-0 h-full w-64 bg-white border-r border-green-200 z-50 transform transition-transform duration-300 font-['Poppins'] ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full p-4">
          <div className="flex justify-between items-center mb-6">
            <div className="text-xl font-semibold bg-gradient-to-r from-green-600 to-emerald-600 text-transparent bg-clip-text">
              SafeSpace
            </div>
            <button
              className="p-2 rounded-lg hover:bg-green-50 text-green-600 transition-colors"
              onClick={() => setSidebarOpen(false)}
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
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

          <nav className="flex flex-col gap-2">
            {mainNav.map((item) => (
              <div key={item.name}>
                {item.children ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenParent((prev) =>
                          prev === item.name ? null : item.name
                        )
                      }
                      className={`w-full flex items-center gap-2 rounded-lg px-4 py-2 text-sm transition-all duration-200 ${
                        openParent === item.name
                          ? "text-green-700 bg-green-50 font-semibold"
                          : "text-gray-700 hover:text-green-700 hover:bg-green-50 font-normal"
                      }`}
                      aria-expanded={openParent === item.name}
                    >
                      <img src={item.icon} alt="" className="h-4 w-4" />
                      <span className="whitespace-nowrap text-left">
                        {item.name}
                      </span>
                      <span className="ml-auto inline-flex items-center">
                        <span
                          className="inline-flex items-center justify-center h-5 w-5 rounded-full border border-green-400 mr-2"
                          aria-hidden="true"
                        >
                          <svg
                            className="h-3 w-3 text-green-600"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <path d="M6 9l4 4 4-4" />
                          </svg>
                        </span>
                        <svg
                          className={`w-3 h-3 text-gray-400 transform transition-transform duration-150 ${
                            openParent === item.name ? "rotate-90" : "rotate-0"
                          }`}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                        >
                          <path
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M9 5l7 7-7 7"
                          />
                        </svg>
                      </span>
                    </button>

                    {openParent === item.name && (
                      <div className="ml-6 mt-1 flex flex-col gap-1">
                        {item.children.map((c) => (
                          <NavLink
                            key={c.name}
                            to={c.href}
                            onClick={() => {
                              setSidebarOpen(false);
                              setOpenParent(null);
                            }}
                            className={({ isActive }) =>
                              `px-3 py-2 rounded-md text-sm transition-colors ${
                                isActive
                                  ? "bg-green-50 text-green-700 font-semibold"
                                  : "text-gray-700 hover:bg-green-50 hover:text-green-700"
                              }`
                            }
                          >
                            {c.name}
                          </NavLink>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <NavLink
                    to={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2 rounded-lg px-4 py-2 text-sm transition-all duration-200 ${
                        isActive
                          ? "text-green-700 bg-green-100 font-semibold"
                          : "text-gray-700 hover:text-green-700 hover:bg-green-50 font-normal"
                      }`
                    }
                  >
                    <img src={item.icon} alt="" className="h-4 w-4" />
                    <span className="whitespace-nowrap">{item.name}</span>
                  </NavLink>
                )}
              </div>
            ))}
          </nav>
        </div>
      </aside>
    </>
  );
}

export default AdminNavbar;
