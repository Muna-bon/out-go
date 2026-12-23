import { useState, useEffect, useCallback } from "react";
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

  const checkStatus = useCallback(async () => {
    try {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        setUser(null);
        setRole("user");
        setIsLoading(false);
        return;
      }

      setUser(authUser);

      // Ensure primary admin always has elevated access even before profile query returns
      let resolvedRole =
        (authUser.email || "").toLowerCase() === PRIMARY_ADMIN_EMAIL ? "super_admin" : "user";

      const { data: profileRow } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", authUser.id)
        .maybeSingle();

      if (profileRow?.role) {
        resolvedRole = profileRow.role;
      }

      setRole(resolvedRole);
    } catch {
      // ignore fallback errors
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkStatus();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      checkStatus();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [checkStatus]);

  return {
    user,
    role,
    isAdmin: isAdminIdentity(user?.email, role),
    isSuspended: role.toLowerCase() === "suspended",
    isLoading,
  };
}
