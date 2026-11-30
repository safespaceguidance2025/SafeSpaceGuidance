import { useEffect, useState, useContext } from "react";
import { Link } from "react-router-dom";
import UserContext from "../../UserContext.jsx";
import { Shield, Info } from "lucide-react";

function Settings() {
  const [activeTab, setActiveTab] = useState("privacy");
  const { user } = useContext(UserContext);
  const devDynamosPath =
    user && user.is_superuser ? "/admin_devdynamos" : "/devdynamos";

  useEffect(() => {
    document.title = "Privacy & Website Info | SafeSpace";
  }, []);

  return (
    <div className="min-h-screen py-4 sm:py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent mb-2">
            Privacy & Website Info
          </h1>
          <p className="text-sm sm:text-base text-gray-600">
            Learn about our commitment to your privacy and security
          </p>
        </div>

        {/* Tabs */}
        <div className="flex flex-col sm:flex-row justify-center gap-3 sm:gap-4 mb-6 sm:mb-8">
          <button
            onClick={() => setActiveTab("privacy")}
            className={`flex items-center justify-center gap-2 px-4 sm:px-6 py-3 rounded-lg font-medium transition-all ${
              activeTab === "privacy"
                ? "bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg"
                : "bg-white text-gray-700 border-2 border-green-200 hover:border-green-400"
            }`}
          >
            <Shield className="w-5 h-5" />
            <span className="text-sm sm:text-base">Privacy & Security</span>
          </button>
          <button
            onClick={() => setActiveTab("about")}
            className={`flex items-center justify-center gap-2 px-4 sm:px-6 py-3 rounded-lg font-medium transition-all ${
              activeTab === "about"
                ? "bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg"
                : "bg-white text-gray-700 border-2 border-green-200 hover:border-green-400"
            }`}
          >
            <Info className="w-5 h-5" />
            <span className="text-sm sm:text-base">About SafeSpace</span>
          </button>
        </div>

        {/* Privacy & Security Tab */}
        {activeTab === "privacy" && (
          <div className="bg-white rounded-2xl shadow-2xl border border-green-100 p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-green-700 mb-4 flex items-center gap-2">
                <Shield className="w-5 h-5 sm:w-6 sm:h-6" />
                Privacy & Security Policy
              </h2>
            </div>

            {/* Section 1 */}
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-gray-800 mb-3">
                1. Purpose of SafeSpace
              </h3>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                SafeSpace is a digital platform developed to help students
                connect confidentially with the Guidance Office (Evening
                Program). It provides a safe environment where students can
                request appointments, submit concerns, and receive emotional and
                academic support.
              </p>
            </div>

            {/* Section 2 */}
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-gray-800 mb-3">
                2. Information We Collect
              </h3>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed mb-3">
                SafeSpace may collect and store the following data to provide
                better service:
              </p>
              <ul className="list-disc list-inside space-y-2 text-sm sm:text-base text-gray-700 ml-2 sm:ml-4">
                <li>
                  <strong>Personal Information:</strong> Name, student ID,
                  email, contact number, and gender.
                </li>
                <li>
                  <strong>Account Data:</strong> Login credentials (email and
                  password, securely hashed).
                </li>
                <li>
                  <strong>Usage Data:</strong> Log-in activities, appointment
                  records, and system interactions.
                </li>
              </ul>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed mt-3">
                All data is collected with your consent and only for official
                guidance and counseling purposes.
              </p>
            </div>

            {/* Section 3 */}
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-gray-800 mb-3">
                3. How We Protect Your Data
              </h3>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed mb-3">
                We use multiple layers of security to protect your information:
              </p>
              <ul className="list-disc list-inside space-y-2 text-sm sm:text-base text-gray-700 ml-2 sm:ml-4">
                <li>Encrypted database connections (SSL)</li>
                <li>Password hashing (bcrypt)</li>
                <li>
                  Role-based access control (only authorized staff can access
                  student data)
                </li>
                <li>Regular monitoring and backups</li>
              </ul>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed mt-3">
                Your data will never be sold, shared, or disclosed outside the
                school without your explicit consent, unless required by law or
                safety protocols.
              </p>
            </div>

            {/* Section 4 */}
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-gray-800 mb-3">
                4. User Responsibilities
              </h3>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed mb-3">
                Students are responsible for:
              </p>
              <ul className="list-disc list-inside space-y-2 text-sm sm:text-base text-gray-700 ml-2 sm:ml-4">
                <li>Keeping their login credentials private.</li>
                <li>
                  Avoiding sharing personal information with others through the
                  platform.
                </li>
                <li>
                  Reporting suspicious activity or security concerns to the
                  Guidance Office (Evening Program).
                </li>
              </ul>
            </div>

            {/* Section 5 */}
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-gray-800 mb-3">
                5. Data Access and Deletion
              </h3>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed mb-3">
                Users have the right to:
              </p>
              <ul className="list-disc list-inside space-y-2 text-sm sm:text-base text-gray-700 ml-2 sm:ml-4">
                <li>
                  <strong>Access and update personal data</strong> – Users may
                  view or modify their personal information.
                </li>
                <li>
                  <strong>Data deletion</strong> – Accounts will be deleted once
                  the Access Years (6 years) are fully consumed. The expiration
                  and removal of accounts and their associated data will be
                  performed only by the authorized staff of the Guidance
                  Office/SafeSpace.
                </li>
              </ul>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed mt-3">
                Requests related to accessing or updating personal data can be
                made directly through the Guidance Office (Evening Program).
              </p>
            </div>
          </div>
        )}

        {/* About SafeSpace Tab */}
        {activeTab === "about" && (
          <div className="bg-white rounded-2xl shadow-2xl border border-green-100 p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-green-700 mb-4 flex items-center gap-2">
                <Info className="w-5 h-5 sm:w-6 sm:h-6" />
                About SafeSpace
              </h2>
            </div>

            {/* What is SafeSpace */}
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-gray-800 mb-3">
                What is SafeSpace?
              </h3>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                SafeSpace is a digital platform created by students developers
                for students — a secure and supportive space where you can reach
                out to your Guidance Office (Evening Program) for counseling,
                guidance sessions, and emotional support.
              </p>
            </div>

            {/* Mission */}
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-gray-800 mb-3">
                Our Mission
              </h3>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                The Guidance Office-Evening Program aims to develop a
                well-functioning individual by helping him/her utilize his/her
                own potential to the fullest and plan his/her future in
                accordance with his/her abilities, interest and needs. Also, by
                helping him/her understand himself/herself and his/her world.
              </p>
            </div>

            {/* Vision */}
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-gray-800 mb-3">
                Our Vision
              </h3>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                To produce well-functioning and well-mannered young generations
                with integrity and dignified behaviors as future competent and
                noble professionals someday.
              </p>
            </div>

            {/* Office Objectives */}
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-gray-800 mb-3">
                Office Objectives
              </h3>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                The guidance evening staff aims to:
                <br />
                <br />
                1. Identify the students' needs in relation to their overall
                well-being, including their spiritual and emotional health.
                <br />
                2. Provide services that are necessary and useful for the
                students’ welfare and development based on their individual
                needs.
                <br />
                3. Equip students with the skills, characteristics, and
                behaviors needed for career success through the implementation
                of structured programs and activities.
              </p>
            </div>

            {/* Core Values */}
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-gray-800 mb-3">
                Core Values
              </h3>
              <div className="space-y-3 sm:space-y-4">
                <div className="flex gap-3">
                  <div className="w-2 h-2 rounded-full bg-green-500 mt-2 flex-shrink-0"></div>
                  <div>
                    <p className="text-sm sm:text-base font-semibold text-gray-800">
                      Confidentiality
                    </p>
                    <p className="text-sm sm:text-base text-gray-700">
                      Your data stays private and secure.
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-2 h-2 rounded-full bg-green-500 mt-2 flex-shrink-0"></div>
                  <div>
                    <p className="text-sm sm:text-base font-semibold text-gray-800">
                      Empathy
                    </p>
                    <p className="text-sm sm:text-base text-gray-700">
                      Every message and appointment is handled with care.
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-2 h-2 rounded-full bg-green-500 mt-2 flex-shrink-0"></div>
                  <div>
                    <p className="text-sm sm:text-base font-semibold text-gray-800">
                      Accessibility
                    </p>
                    <p className="text-sm sm:text-base text-gray-700">
                      Help is only one click away.
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-2 h-2 rounded-full bg-green-500 mt-2 flex-shrink-0"></div>
                  <div>
                    <p className="text-sm sm:text-base font-semibold text-gray-800">
                      Trust
                    </p>
                    <p className="text-sm sm:text-base text-gray-700">
                      Built between students and the Guidance Office.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Developed By */}
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-4 sm:p-6 border-2 border-green-200">
              <h3 className="text-lg sm:text-xl font-semibold text-gray-800 mb-3">
                Developed By
              </h3>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                SafeSpace is proudly developed by{" "}
                <Link
                  to={devDynamosPath}
                  className="text-green-700 font-semibold hover:underline"
                >
                  DevDynamos
                </Link>
                , BSIT students from{" "}
                <strong className="text-green-700">
                  Cebu Technological University
                </strong>
                , in collaboration with the Guidance Office (Evening Program).
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Settings;
