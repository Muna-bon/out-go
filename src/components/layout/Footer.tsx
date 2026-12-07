import { Link } from "react-router-dom";
import { Mail, Globe, ShieldCheck } from "lucide-react";
import Logo from "@/components/brand/Logo";

const platformLinks = [
  { name: "Discover Activities", path: "/discover" },
  { name: "Browse Events", path: "/events" },
  { name: "Gyms & Studios", path: "/vendors" },
  { name: "How It Works", path: "/how-it-works" },
  { name: "Partner With Us", path: "/vendor-signup" },
];

const categoryLinks = [
  { name: "Walking & Jogging", path: "/category/walking-jogging" },
  { name: "Fitness & Workouts", path: "/category/fitness-workouts" },
  { name: "Hiking", path: "/category/hiking" },
  { name: "Cycling", path: "/category/cycling" },
  { name: "Wellness Programs", path: "/category/wellness-programs" },
  { name: "Gym Programs", path: "/category/gym-programs" },
];

const Footer = () => {
  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800/80">
      <div className="container-app py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="lg:col-span-1">
            <Link to="/" className="inline-block mb-4 transition-transform duration-200 hover:scale-[1.02]">
              <Logo lightText={true} size="md" />
            </Link>
            <p className="text-slate-400 text-sm leading-relaxed mb-5">
              Connect with real workout partners, join local outdoor events, and build an active lifestyle together.
            </p>
            <div className="inline-flex items-center gap-2 text-xs text-sky-400 bg-sky-500/10 border border-sky-500/20 px-3 py-1.5 rounded-full">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Verified Active Community</span>
            </div>
          </div>

          {/* Platform */}
          <div>
            <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-4">Platform</h4>
            <ul className="space-y-3">
              {platformLinks.map((item) => (
                <li key={item.name}>
                  <Link to={item.path} className="text-slate-400 hover:text-sky-400 transition-colors text-sm">
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-4">Categories</h4>
            <ul className="space-y-3">
              {categoryLinks.map((item) => (
                <li key={item.name}>
                  <Link to={item.path} className="text-slate-400 hover:text-sky-400 transition-colors text-sm">
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Get in Touch */}
          <div>
            <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-4">Get Started</h4>
            <ul className="space-y-3.5">
              <li className="flex items-center gap-2.5 text-sm text-slate-400">
                <Globe className="h-4 w-4 text-sky-400 shrink-0" />
                <span>Available across local cities &amp; neighborhoods</span>
              </li>
              <li className="flex items-center gap-2.5 text-sm text-slate-400">
                <Mail className="h-4 w-4 text-sky-400 shrink-0" />
                <span>support@outgo.app</span>
              </li>
            </ul>
            <div className="mt-5 flex gap-2.5">
              <Link
                to="/signup"
                className="text-xs font-semibold px-4 py-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                Create Account
              </Link>
              <Link
                to="/login"
                className="text-xs font-medium px-4 py-2 rounded-xl bg-white/10 text-white hover:bg-white/15 transition-colors"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-slate-500 text-sm">© 2026 OutGo. All rights reserved.</p>
          <div className="flex gap-6">
            <Link to="/privacy-policy" className="text-slate-400 hover:text-white text-sm transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms-of-service" className="text-slate-400 hover:text-white text-sm transition-colors">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
