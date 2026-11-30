import { Link } from "react-router-dom";
import { useContext } from "react";
import { UserContext } from "../UserContext.jsx";
import logo from "../assets/logo.png";
import privacy from "../assets/privacy.png";
import phone from "../assets/phone.png";
import mail from "../assets/mail.png";

function Footer() {
  const { user } = useContext(UserContext);
  const devDynamosPath =
    user && user.is_superuser ? "/admin_devdynamos" : "/devdynamos";

  return (
    <footer className="bg-white border-t border-green-100 mt-8">
      <div className="container mx-auto px-4 py-6">
        <div className="max-w-xl mx-auto text-center">
          <div className="mb-3">
            <div className="mx-auto h-12 w-12 rounded-full border-4 border-green-400 overflow-hidden bg-white flex items-center justify-center">
              <span className="sr-only">SafeSpace logo</span>
              <img
                src={logo}
                alt="SafeSpace"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <h4 className="text-base font-semibold mb-0">
            <span className="bg-gradient-to-r from-green-600 to-emerald-600 text-transparent bg-clip-text">
              SafeSpace
            </span>
          </h4>
          <p className="text-xs text-gray-600 mb-2">
            A Safe Space for Student Growth & Wellness
          </p>
          <p className="text-xs text-gray-600 mb-2">
            Supporting students on their journey to mental health and academic
            success.{" "}
          </p>

          <div className="flex items-center justify-center gap-3 mb-4">
            <Link
              to="/settings"
              className="group rounded-full px-2 py-1 flex items-center gap-2 hover:bg-green-50 transition-colors"
            >
              <div className="p-1 rounded-full bg-white border border-green-100 group-hover:bg-green-50 transition-colors">
                <img src={privacy} alt="Privacy" className="h-4 w-4" />
              </div>
              <span className="text-xs font-medium text-gray-700 group-hover:text-green-700">
                Privacy
              </span>
            </Link>

            <div className="group rounded-full px-2 py-1 flex items-center gap-2 hover:bg-green-50 transition-colors">
              <div className="p-1 rounded-full bg-white border border-green-100 group-hover:bg-green-50 transition-colors">
                <img src={phone} alt="Phone" className="h-4 w-4" />
              </div>
              <div className="text-xs font-medium text-gray-700 group-hover:text-green-700 text-left">
                <div className="leading-tight">Telephone</div>
                <div className="text-2xs text-gray-500">
                  402-4060 local #1127
                </div>
              </div>
            </div>

            <div className="group rounded-full px-2 py-1 flex items-center gap-2 hover:bg-green-50 transition-colors">
              <div className="p-1 rounded-full bg-white border border-green-100 group-hover:bg-green-50 transition-colors">
                <img src={mail} alt="Mail" className="h-4 w-4" />
              </div>
              <div className="text-xs font-medium text-gray-700 group-hover:text-green-700 text-left">
                <div className="leading-tight">Email</div>
                <div className="text-2xs text-gray-500">
                  guidanceeve@ctu.edu.ph
                </div>
                <div className="text-2xs text-gray-500">
                  nimfa.batiancila@ctu.edu.ph
                </div>
              </div>
            </div>
          </div>

          <div className="text-center text-xs text-gray-500">
            <div className="mb-1">
              This site was created by{" "}
              <Link
                to={devDynamosPath}
                className="text-green-700 font-semibold hover:underline"
              >
                DevDynamos
              </Link>
            </div>
            &copy; {new Date().getFullYear()} SafeSpace. All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
