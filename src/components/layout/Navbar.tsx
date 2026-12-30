import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Menu,
  X,
  Search,
  User,
  LogOut,
  Settings,
  MessageCircle,
  Shield,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import Logo from "@/components/brand/Logo";
import SearchDialog from "@/components/dialogs/SearchDialog";
import NotificationsDropdown from "@/components/dropdowns/NotificationsDropdown";
import LocationPicker from "@/components/dropdowns/LocationPicker";
import { supabase } from "@/integrations/supabase/client";
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
import { useAdminStatus } from "@/hooks/useAdminStatus";

const publicNavLinks = [
  { name: "Discover", path: "/discover" },
  { name: "Events", path: "/events" },
  { name: "Gyms & Studios", path: "/vendors" },
  { name: "How It Works", path: "/how-it-works" },
];

const authNavLinks = [
  { name: "Discover", path: "/discover" },
  { name: "Partners", path: "/find-partner" },
  { name: "Events", path: "/events" },
  { name: "Gyms", path: "/vendors" },
  { name: "Create", path: "/create" },
];

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const { unreadTotal } = useUnreadMessages();
  const { user: adminAuthUser, isAdmin, isLoading: isAdminLoading } = useAdminStatus();
  const showAdminNav = !isAdminLoading && Boolean(user) && Boolean(adminAuthUser) && user.id === adminAuthUser.id && isAdmin;

  const handleSignOut = async () => {
    try {
      localStorage.removeItem("outgo_user_profile");
      await supabase.auth.signOut();
      toast.success("Logged out successfully");
      navigate("/");
    } catch (err: any) {
      toast.error("Error signing out");
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const visibleLinks = user ? authNavLinks : publicNavLinks;

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-md border-b border-border/70">
        <div className="container-app">
          <div className="flex items-center justify-between h-16 lg:h-20 gap-3">
            {/* Left: Brand Logo */}
            <Link
              to="/"
              className="flex items-center shrink-0 transition-transform duration-200 hover:scale-[1.02]"
            >
              <Logo size="md" />
            </Link>

            {/* Center: Desktop Navigation */}
            <div className="hidden lg:flex items-center justify-center gap-2 flex-1 min-w-0">
              {visibleLinks.map((link) => {
                const isActive =
                  location.pathname === link.path ||
                  (link.path === "/find-partner" && location.pathname.startsWith("/partner/")) ||
                  (link.path === "/vendors" && location.pathname.startsWith("/vendors/"));

                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-foreground/80 hover:text-foreground hover:bg-muted/80"
                    }`}
                  >
                    {link.name}
                  </Link>
                );
              })}
            </div>

            {/* Right: Desktop Actions */}
            <div className="hidden lg:flex items-center justify-end gap-1.5 shrink-0">
              {user ? (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-foreground h-9 w-9 rounded-lg shrink-0"
                    onClick={() => setSearchOpen(true)}
                    aria-label="Search activities"
                  >
                    <Search className="h-4 w-4" />
                  </Button>

                  {/* Chat / Messages Icon with Red Unread Dot */}
                  <Link to="/my-pairings" className="shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-foreground h-9 w-9 rounded-lg relative"
                      aria-label="Chats and Pairings"
                      title={unreadTotal > 0 ? `${unreadTotal} unread message(s)` : "Messages & Pairings"}
                    >
                      <MessageCircle className="h-4 w-4" />
                      {unreadTotal > 0 && (
                        <span
                          className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-background animate-pulse"
                          aria-label={`${unreadTotal} unread messages`}
                        />
                      )}
                    </Button>
                  </Link>

                  <NotificationsDropdown user={user} />
                  <LocationPicker />

                  <div className="w-px h-5 bg-border mx-1 shrink-0" />

                  {showAdminNav && (
                    <Link to="/admin" className="shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-9 gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 rounded-lg whitespace-nowrap"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        Admin
                      </Button>
                    </Link>
                  )}

                  <Link to="/profile" className="shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 gap-1.5 border-primary/30 text-primary hover:bg-primary/10 rounded-lg whitespace-nowrap"
                    >
                      <User className="h-4 w-4" />
                      Profile
                    </Button>
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleSignOut}
                    className="h-9 gap-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg whitespace-nowrap shrink-0"
                    title="Log out of your account"
                  >
                    <LogOut className="h-4 w-4" />
                    <span className="hidden xl:inline">Log out</span>
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/login" className="shrink-0">
                    <Button variant="ghost" size="sm" className="h-9 px-4 rounded-lg whitespace-nowrap">
                      Log in
                    </Button>
                  </Link>
                  <Link to="/signup" className="shrink-0">
                    <Button size="sm" className="h-9 px-5 rounded-lg font-semibold shadow-sm whitespace-nowrap">
                      Get Started
                    </Button>
                  </Link>
                </>
              )}
            </div>

            {/* Mobile Controls + Menu Button */}
            <div className="flex lg:hidden items-center gap-1.5 shrink-0">
              {user && (
                <>
                  <Link to="/my-pairings" className="relative p-2 rounded-lg hover:bg-muted">
                    <MessageCircle className="h-5 w-5 text-foreground/80" />
                    {unreadTotal > 0 && (
                      <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-background animate-pulse" />
                    )}
                  </Link>
                  <NotificationsDropdown user={user} />
                </>
              )}
              <button
                onClick={() => setIsOpen(!isOpen)}
                className="p-2 rounded-lg hover:bg-muted transition-colors shrink-0"
                aria-label="Toggle menu"
              >
                {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden bg-background border-b border-border overflow-y-auto max-h-[calc(100dvh-4rem)]"
            >
              <div className="container-app py-4 space-y-1.5">
                {user && (
                  <button
                    onClick={() => {
                      setSearchOpen(true);
                      setIsOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-muted text-muted-foreground mb-2"
                  >
                    <Search className="h-5 w-5" />
                    <span>Search activities...</span>
                  </button>
                )}

                {visibleLinks.map((link) => (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setIsOpen(false)}
                    className={`block px-4 py-3 rounded-xl text-base font-medium transition-colors ${
                      location.pathname === link.path
                        ? "bg-primary/10 text-primary"
                        : "text-foreground/75 hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    {link.name}
                  </Link>
                ))}

                {user && (
                  <>
                    <Link
                      to="/my-pairings"
                      onClick={() => setIsOpen(false)}
                      className="flex items-center justify-between px-4 py-3 rounded-xl text-base font-medium text-foreground/75 hover:text-foreground hover:bg-muted"
                    >
                      <span>Chats &amp; Pairings</span>
                      {unreadTotal > 0 && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 bg-red-500/10 px-2 py-0.5 rounded-full">
                          <span className="w-2 h-2 rounded-full bg-red-500" />
                          {unreadTotal} new
                        </span>
                      )}
                    </Link>
                    <Link
                      to="/my-activities"
                      onClick={() => setIsOpen(false)}
                      className="block px-4 py-3 rounded-xl text-base font-medium text-foreground/75 hover:text-foreground hover:bg-muted"
                    >
                      My Activities &amp; Bookings
                    </Link>
                    <Link
                      to="/vendor-dashboard"
                      onClick={() => setIsOpen(false)}
                      className="block px-4 py-3 rounded-xl text-base font-medium text-foreground/75 hover:text-foreground hover:bg-muted"
                    >
                      Vendor Dashboard
                    </Link>
                    {showAdminNav && (
                      <Link
                        to="/admin"
                        onClick={() => setIsOpen(false)}
                        className="flex items-center gap-2 px-4 py-3 rounded-xl text-base font-semibold text-amber-800 bg-amber-500/10"
                      >
                        <Shield className="h-4 w-4" />
                        Admin Console
                      </Link>
                    )}
                    <div className="pt-2 pb-1 px-4 flex items-center justify-between border-t border-border/50 mt-2">
                      <span className="text-xs text-muted-foreground font-medium">Current Location</span>
                      <LocationPicker />
                    </div>
                  </>
                )}

                <div className="pt-4 border-t border-border/50 flex flex-col gap-2">
                  {user ? (
                    <>
                      <Link to="/profile" onClick={() => setIsOpen(false)}>
                        <Button className="w-full gap-2 rounded-xl">
                          <User className="h-4 w-4" />
                          My Profile
                        </Button>
                      </Link>
                      <Link to="/settings" onClick={() => setIsOpen(false)}>
                        <Button variant="outline" className="w-full gap-2 rounded-xl">
                          <Settings className="h-4 w-4" />
                          Settings
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setIsOpen(false);
                          handleSignOut();
                        }}
                        className="w-full gap-2 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10"
                      >
                        <LogOut className="h-4 w-4" />
                        Log out
                      </Button>
                    </>
                  ) : (
                    <>
                      <Link to="/login" onClick={() => setIsOpen(false)}>
                        <Button variant="outline" className="w-full rounded-xl">
                          Log in
                        </Button>
                      </Link>
                      <Link to="/signup" onClick={() => setIsOpen(false)}>
                        <Button className="w-full rounded-xl">
                          Get Started Free
                        </Button>
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
};

export default Navbar;
