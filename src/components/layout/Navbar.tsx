import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, Search, User, LogOut, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import Logo from "@/components/brand/Logo";
import SearchDialog from "@/components/dialogs/SearchDialog";
import NotificationsDropdown from "@/components/dropdowns/NotificationsDropdown";
import LocationPicker from "@/components/dropdowns/LocationPicker";
import { supabase } from "@/integrations/supabase/client";

const publicNavLinks = [
  { name: "Discover", path: "/discover" },
  { name: "Events", path: "/events" },
  { name: "Gyms & Vendors", path: "/vendors" },
  { name: "How It Works", path: "/how-it-works" },
];

const authNavLinks = [
  { name: "Discover", path: "/discover" },
  { name: "Find Partner", path: "/find-partner" },
  { name: "My Pairings", path: "/my-pairings" },
  { name: "Events", path: "/events" },
  { name: "Gyms & Vendors", path: "/vendors" },
  { name: "Create", path: "/create" },
];

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const location = useLocation();
  const navigate = useNavigate();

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
      <nav className="fixed top-0 left-0 right-0 z-50 bg-background/90 backdrop-blur-md border-b border-border/60">
        <div className="container-app">
          <div className="flex items-center justify-between h-16 lg:h-20 gap-4">
            {/* Left: Brand Logo */}
            <Link
              to="/"
              className="flex items-center shrink-0 transition-transform duration-200 hover:scale-[1.02]"
            >
              <Logo size="md" />
            </Link>

            {/* Center: Desktop Navigation */}
            <div className="hidden lg:flex items-center justify-center gap-1 flex-1 min-w-0">
              {visibleLinks.map((link) => {
                const isActive =
                  location.pathname === link.path ||
                  (link.path === "/find-partner" && location.pathname.startsWith("/partner/"));

                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={`px-3.5 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-all duration-200 ${
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-foreground/75 hover:text-foreground hover:bg-muted/80"
                    }`}
                  >
                    {link.name}
                  </Link>
                );
              })}
            </div>

            {/* Right: Desktop Actions */}
            <div className="hidden lg:flex items-center justify-end gap-2 shrink-0">
              {user ? (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-foreground h-9 w-9 rounded-xl shrink-0"
                    onClick={() => setSearchOpen(true)}
                    aria-label="Search activities"
                  >
                    <Search className="h-4 w-4" />
                  </Button>
                  <NotificationsDropdown user={user} />
                  <LocationPicker />
                  <div className="w-px h-5 bg-border mx-1 shrink-0" />
                  <Link to="/profile" className="shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 gap-2 border-primary/30 text-primary hover:bg-primary/10 rounded-xl whitespace-nowrap"
                    >
                      <User className="h-4 w-4" />
                      Profile
                    </Button>
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleSignOut}
                    className="h-9 gap-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl whitespace-nowrap shrink-0"
                    title="Log out of your account"
                  >
                    <LogOut className="h-4 w-4" />
                    <span className="hidden xl:inline">Log out</span>
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/login" className="shrink-0">
                    <Button variant="ghost" size="sm" className="h-9 px-4 rounded-xl whitespace-nowrap">
                      Log in
                    </Button>
                  </Link>
                  <Link to="/signup" className="shrink-0">
                    <Button size="sm" className="h-9 px-5 rounded-xl font-semibold shadow-sm whitespace-nowrap">
                      Get Started
                    </Button>
                  </Link>
                </>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="lg:hidden p-2 rounded-xl hover:bg-muted transition-colors shrink-0"
              aria-label="Toggle menu"
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden bg-background border-b border-border overflow-hidden"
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
                    <div className="pt-2 pb-1 px-4 flex items-center justify-between border-t border-border/50 mt-2">
                      <span className="text-xs text-muted-foreground font-medium">Current Location</span>
                      <LocationPicker />
                    </div>
                    <Link
                      to="/my-activities"
                      onClick={() => setIsOpen(false)}
                      className="block px-4 py-3 rounded-xl text-base font-medium text-foreground/75 hover:text-foreground hover:bg-muted"
                    >
                      My Activities
                    </Link>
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

      {/* Search Dialog */}
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
};

export default Navbar;
