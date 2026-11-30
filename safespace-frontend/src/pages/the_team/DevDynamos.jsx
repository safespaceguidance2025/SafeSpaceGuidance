import { useEffect, useState, useContext } from "react";
import { Link } from "react-router-dom";
import UserContext from "../../UserContext.jsx";
import juliana from "../../assets/juliana.png";
import zandro from "../../assets/zandro.png";
import rosheen from "../../assets/rosheen.png";
import michelle from "../../assets/michelle.png";

const MEMBERS = [
  {
    name: "Juliana Tumulak",
    role: "Project Manager",
    bio: "BSIT student who designs the UI, implements React components, and helps keep the app accessible and responsive.",
    image: juliana,
  },
  {
    name: "Zandro Francis Delgado",
    role: "Programmer",
    bio: "BSIT student who builds and maintains the Django API, authentication flows, and data models.",
    image: zandro,
  },
  {
    name: "Rosheen Sagadsad",
    role: "Programmer",
    bio: "BSIT student who creates mockups, improves UX, and runs tests to ensure a smooth user experience.",
    image: rosheen,
  },
  {
    name: "Michelle Lopez",
    role: "Programmer",
    bio: "BSIT student who wires up deployment, CI tooling, and integrations like email and OAuth providers.",
    image: michelle,
  },
];

function DevDynamos() {
  useEffect(() => {
    document.title = "DevDynamos — The Team | SafeSpace";
  }, []);

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 30);
    return () => clearTimeout(t);
  }, []);

  const { user } = useContext(UserContext);
  const homePath = !user
    ? "/"
    : user && user.is_superuser
    ? "/admin"
    : "/dashboard";

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 font-['Poppins'] px-4 py-8">
      <div className="w-full max-w-7xl">
        <div className="relative bg-white rounded-2xl shadow-2xl p-6 sm:p-8 md:p-10 lg:p-12 border border-green-100">
          {/* Back to dashboard button (top-left) */}
          <Link
            to={homePath}
            className="sm:absolute left-3 top-3 sm:left-6 sm:top-6 inline-flex items-center gap-2 text-sm sm:text-sm md:text-sm text-green-700 bg-white border border-green-100 rounded-full px-3 py-2 shadow-sm hover:bg-green-50 z-10"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="text-green-700"
            >
              <path
                d="M15 18l-6-6 6-6"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Go Back
          </Link>

          {/* Header */}
          <div className="text-center mb-6 px-2 lg:px-0">
            <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
              Meet the Creators - DevDynamos
            </h1>
            <p className="mt-2 text-sm sm:text-base text-gray-700 max-w-2xl mx-auto">
              We are four BSIT students from Cebu Technological University
              building SafeSpace — a secure, student-centered platform to
              connect with the Guidance Office (Evening Program). This website
              is part of our Applications Development and Emerging Technologies
              final academic project under our Instructor Pet Andrew Nacua, Ph.
              D.
            </p>
          </div>

          {/* Members grid (responsive, wide on desktop) */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {MEMBERS.map((m, idx) => (
              <article
                key={m.name}
                style={{ transitionDelay: `${idx * 80}ms` }}
                className={`bg-green-50/60 rounded-xl p-4 md:p-5 border border-green-100 flex flex-col gap-3 h-full transform transition-all duration-500 ease-out hover:scale-105 hover:shadow-lg ${
                  mounted
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 translate-y-4"
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 md:h-16 md:w-16 lg:h-20 lg:w-20 aspect-square rounded-full flex items-center justify-center bg-white border-4 border-green-400 text-green-700 font-bold text-sm md:text-base overflow-hidden shadow-sm flex-shrink-0">
                    {m.image ? (
                      <img
                        src={m.image}
                        alt={`${m.name} avatar`}
                        className="w-full h-full object-cover object-center block"
                      />
                    ) : (
                      <span>
                        {m.name
                          .split(" ")
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join("")}
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm md:text-base font-semibold text-gray-900">
                      {m.name}
                    </h3>
                    <p className="text-xs md:text-sm text-green-700">
                      {m.role} · BSIT
                    </p>
                  </div>
                </div>
                <p className="text-sm md:text-sm text-gray-700">{m.bio}</p>
                <div className="mt-auto flex items-center justify-between">
                  <span className="text-xs text-gray-500">
                    Academic Project · 2025
                  </span>
                </div>
              </article>
            ))}
          </section>

          {/* Footer inside card */}
          <div className="mt-6 text-center text-xs text-gray-600">
            Developed by <strong className="text-green-700">DevDynamos</strong>{" "}
            — BSIT students, Cebu Technological University.
          </div>
        </div>
      </div>
    </div>
  );
}

export default DevDynamos;
