import { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import {
  Activity,
  ArrowLeft,
  Building2,
  CreditCard,
  LayoutDashboard,
  Settings,
  Shield,
  Users,
} from "lucide-react";

interface AdminLayoutProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

const ADMIN_NAV = [
  { label: "Overview", path: "/admin", icon: LayoutDashboard },
  { label: "Users & Roles", path: "/admin/users", icon: Users },
  { label: "Vendors", path: "/admin/vendors", icon: Building2 },
  { label: "Activities", path: "/admin/events", icon: Activity },
  { label: "Revenue & Fees", path: "/admin/revenue", icon: CreditCard },
  { label: "Safety & Reports", path: "/admin/moderation", icon: Shield },
  { label: "Settings", path: "/admin/settings", icon: Settings },
];

export default function AdminLayout({ title, subtitle, actions, children }: AdminLayoutProps) {
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/80">
      <Navbar />

      <div className="flex-1 pt-16 lg:pt-20 flex flex-col md:flex-row max-w-[1440px] w-full mx-auto">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex md:flex-col w-60 lg:w-64 shrink-0 border-r border-slate-200 bg-white px-4 py-6 gap-6">
          <div>
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              OutGo Admin Console
            </p>
            <nav className="mt-3 space-y-1">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                const active =
                  item.path === "/admin" ? pathname === "/admin" : pathname.startsWith(item.path);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? "bg-slate-950 text-white"
                        : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="mt-auto pt-4 border-t border-slate-100">
            <Link
              to="/discover"
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-950 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Live App
            </Link>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Mobile Horizontal Nav */}
          <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2.5 overflow-x-auto scrollbar-hide">
            <div className="flex items-center gap-1.5 min-w-max">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                const active =
                  item.path === "/admin" ? pathname === "/admin" : pathname.startsWith(item.path);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? "bg-slate-950 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
                )}
              </div>
              {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
            </header>

            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
