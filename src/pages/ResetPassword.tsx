import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import Logo from "@/components/brand/Logo";

const ResetPassword = () => {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [hasValidSession, setHasValidSession] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUpdated, setIsUpdated] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    const verifyRecovery = async () => {
      try {
        // Handle error messages returned directly in URL hash/query by Supabase
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
        const queryParams = new URLSearchParams(window.location.search);
        const urlError = hashParams.get("error_description") || queryParams.get("error_description");
        if (urlError) {
          if (isMounted) {
            setErrorMsg(decodeURIComponent(urlError.replace(/\+/g, " ")));
            setHasValidSession(false);
            setIsCheckingSession(false);
          }
          return;
        }

        // If PKCE code is present in query params, exchange it for session
        const code = queryParams.get("code");
        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            console.warn("Code exchange warning:", exchangeError.message);
          }
        }

        // Check if Supabase already set a recovery session from URL hash or code
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session && isMounted) {
          setHasValidSession(true);
          setIsCheckingSession(false);
          return;
        }

        // Give Supabase auth client a brief moment to parse hash tokens
        setTimeout(async () => {
          if (!isMounted) return;
          const {
            data: { session: retrySession },
          } = await supabase.auth.getSession();
          setHasValidSession(Boolean(retrySession));
          setIsCheckingSession(false);
        }, 800);
      } catch (err) {
        console.error("Recovery check error:", err);
        if (isMounted) {
          setIsCheckingSession(false);
        }
      }
    };

    verifyRecovery();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      if (event === "PASSWORD_RECOVERY" || (session && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED"))) {
        setHasValidSession(true);
        setIsCheckingSession(false);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match. Please re-enter them carefully.");
      return;
    }

    setIsUpdating(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        toast.error(error.message);
      } else {
        setIsUpdated(true);
        toast.success("Password updated successfully!", {
          description: "Your new password is active. You can sign in or continue to your profile.",
        });
      }
    } catch (err: any) {
      const msg = err?.message || "Failed to update password. Please try again.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSignInWithNewPassword = async () => {
    await supabase.auth.signOut();
    navigate("/login?reset_success=true");
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-card p-8 rounded-2xl border border-border shadow-sm"
      >
        <div className="mb-8 flex items-center justify-between">
          <Link to="/" className="inline-block">
            <Logo size="md" />
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary bg-primary/10 px-2.5 py-1 rounded-full">
            <ShieldCheck className="h-3.5 w-3.5" />
            Security
          </span>
        </div>

        {isCheckingSession ? (
          <div className="py-12 text-center space-y-4">
            <RefreshCw className="h-8 w-8 animate-spin text-primary mx-auto" />
            <p className="text-sm text-muted-foreground">Verifying your password reset link...</p>
          </div>
        ) : isUpdated ? (
          <div className="space-y-6 text-center py-2">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground mb-2">Password Reset Complete!</h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Your OutGo password has been successfully updated. You can now continue to your profile or sign in fresh with your new password.
              </p>
            </div>
            <div className="space-y-3 pt-2">
              <Button
                className="w-full gap-2"
                size="lg"
                onClick={() => navigate("/profile")}
              >
                Continue to My Profile
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={handleSignInWithNewPassword}
              >
                Sign Out &amp; Sign In with New Password
              </Button>
            </div>
          </div>
        ) : !hasValidSession ? (
          <div className="space-y-6 text-center py-2">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-destructive/10 flex items-center justify-center">
              <AlertCircle className="h-7 w-7 text-destructive" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground mb-2">Reset link expired or invalid</h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {errorMsg || "This password reset link is no longer valid or has already been used. Please request a fresh reset link."}
              </p>
            </div>
            <div className="space-y-3 pt-2">
              <Link to="/forgot-password">
                <Button className="w-full gap-2" size="lg">
                  Request New Reset Link
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/login" className="block text-sm text-muted-foreground hover:text-foreground pt-1">
                Back to Sign In
              </Link>
            </div>
          </div>
        ) : (
          <>
            <h1 className="text-2xl sm:text-3xl font-bold mb-2">Set a new password</h1>
            <p className="text-muted-foreground text-sm mb-6">
              Choose a strong new password for your OutGo account.
            </p>

            {errorMsg && (
              <div className="mb-6 p-3.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm font-medium flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="new-password">New Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <Input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="At least 6 characters"
                    className="pl-10 pr-10 h-12"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm New Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <Input
                    id="confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Re-enter your new password"
                    className="pl-10 pr-10 h-12"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                  >
                    {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <Button type="submit" size="lg" className="w-full gap-2" disabled={isUpdating}>
                {isUpdating ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Updating Password...
                  </>
                ) : (
                  <>
                    Save New Password
                    <CheckCircle2 className="h-5 w-5" />
                  </>
                )}
              </Button>
            </form>
          </>
        )}
      </motion.div>
    </div>
  );
};

export default ResetPassword;
