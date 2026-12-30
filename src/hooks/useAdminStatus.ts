import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

const PRIMARY_ADMIN_EMAIL = "maimunahussaini66@gmail.com";

export interface AdminStatusResult {
  user: any;
  role: string;
  isAdmin: boolean;
  isSuspended: boolean;
  isLoading: boolean;
}

export const isAdminIdentity = (email?: string | null, role?: string | null): boolean => {
  const normalizedEmail = (email || "").trim().toLowerCase();
  const normalizedRole = (role || "").trim().toLowerCase();
  return (
    normalizedEmail === PRIMARY_ADMIN_EMAIL ||
    normalizedRole === "admin" ||
    normalizedRole === "super_admin"
  );
};

export function useAdminStatus(): AdminStatusResult {
  const [user, setUser] = useState<any>(null);
  const [role, setRole] = useState<string>("user");
  const [isLoading, setIsLoading] = useState(true);
  const activeCheckIdRef = useRef(0);

  const checkStatus = useCallback(async (knownUser?: any) => {
    const requestId = ++activeCheckIdRef.current;

    try {
      let authUser = knownUser;
      if (authUser === undefined) {
        const { data } = await supabase.auth.getUser();
        authUser = data?.user ?? null;
      }

      if (requestId !== activeCheckIdRef.current) return;

      if (!authUser) {
        setUser(null);
        setRole("user");
        setIsLoading(false);
        return;
      }

      // Immediately clear stale role when user changes before async DB lookup completes
      setUser(authUser);
      const defaultRole =
        (authUser.email || "").trim().toLowerCase() === PRIMARY_ADMIN_EMAIL
          ? "super_admin"
          : "user";
      setRole(defaultRole);

      const { data: profileRow } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", authUser.id)
        .maybeSingle();

      if (requestId !== activeCheckIdRef.current) return;

      if (profileRow?.role) {
        // Primary admin account always retains admin capabilities unless database explicitly overrides differently
        setRole(
          (authUser.email || "").trim().toLowerCase() === PRIMARY_ADMIN_EMAIL
            ? profileRow.role === "suspended"
              ? "super_admin"
              : profileRow.role
            : profileRow.role
        );
      } else {
        setRole(defaultRole);
      }
    } catch {
      // Keep defaultRole already set safely
    } finally {
      if (requestId === activeCheckIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    checkStatus();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session?.user) {
        activeCheckIdRef.current++;
        setUser(null);
        setRole("user");
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      checkStatus(session.user);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [checkStatus]);

  const verifiedAdmin =
    !isLoading && Boolean(user) && isAdminIdentity(user?.email, role);

  return {
    user,
    role,
    isAdmin: verifiedAdmin,
    isSuspended: !isLoading && Boolean(user) && role.trim().toLowerCase() === "suspended",
    isLoading,
  };
}
