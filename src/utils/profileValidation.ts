/**
 * Profile validation utility to check whether a user has filled out
 * all required profile fields to unlock key OutGo features.
 */
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface UserProfileData {
  userId?: string;
  name?: string;
  full_name?: string;
  location?: string;
  bio?: string;
  interests?: string[];
  availability?: string[];
}

interface PendingContinuation {
  actionDescription: string;
  onContinue: () => void;
}

let pendingContinuation: PendingContinuation | null = null;

export const isProfileComplete = (profile: UserProfileData | null | undefined): boolean => {
  if (!profile) return false;

  const name = (profile.full_name || profile.name || "").trim();
  const location = (profile.location || "").trim();
  const bio = (profile.bio || "").trim();
  const hasInterests = Array.isArray(profile.interests) && profile.interests.length > 0;
  const hasAvailability = Array.isArray(profile.availability) && profile.availability.length > 0;

  // Location must not be a generic placeholder
  const isRealLocation =
    location.length > 0 &&
    location !== "Location not set" &&
    location !== "Detecting location...";

  return Boolean(name && isRealLocation && bio && hasInterests && hasAvailability);
};

export const getProfileMissingFields = (profile: UserProfileData | null | undefined): string[] => {
  const missing: string[] = [];
  if (!profile) return ["Display Name", "City / Location", "Short Bio", "Activity Interests", "Workout Schedule"];

  const name = (profile.full_name || profile.name || "").trim();
  const location = (profile.location || "").trim();
  const bio = (profile.bio || "").trim();
  const hasInterests = Array.isArray(profile.interests) && profile.interests.length > 0;
  const hasAvailability = Array.isArray(profile.availability) && profile.availability.length > 0;

  if (!name) missing.push("Display Name");
  if (!location || location === "Location not set" || location === "Detecting location...") {
    missing.push("City / Location");
  }
  if (!bio) missing.push("Short Bio");
  if (!hasInterests) missing.push("Activity Interests");
  if (!hasAvailability) missing.push("Workout Schedule");

  return missing;
};

/**
 * Gets cached profile from localStorage (optionally matching a specific userId)
 */
export const getCachedUserProfile = (expectedUserId?: string): UserProfileData | null => {
  try {
    const cached = localStorage.getItem("outgo_user_profile");
    if (cached) {
      const parsed = JSON.parse(cached) as UserProfileData;
      if (expectedUserId && parsed.userId && parsed.userId !== expectedUserId) {
        return null;
      }
      return parsed;
    }
  } catch (err) {
    console.warn("Could not read cached profile:", err);
  }
  return null;
};

/**
 * Merges Supabase user metadata with local cached profile safely
 * (avoiding empty arrays or placeholders overriding completed values).
 */
export const mergeUserProfile = (user: any, cached: UserProfileData | null): UserProfileData => {
  const meta = user?.user_metadata || {};
  const metaInterests = Array.isArray(meta.interests) && meta.interests.length > 0 ? meta.interests : null;
  const cachedInterests = Array.isArray(cached?.interests) && cached!.interests!.length > 0 ? cached!.interests! : [];

  const metaAvailability = Array.isArray(meta.availability) && meta.availability.length > 0 ? meta.availability : null;
  const cachedAvailability = Array.isArray(cached?.availability) && cached!.availability!.length > 0 ? cached!.availability! : [];

  const metaLoc = (meta.location || "").trim();
  const cachedLoc = (cached?.location || "").trim();
  const validMetaLoc = metaLoc && metaLoc !== "Location not set" && metaLoc !== "Detecting location..." ? metaLoc : "";

  return {
    userId: user?.id || cached?.userId,
    name: (meta.full_name || meta.name || cached?.name || "").trim(),
    full_name: (meta.full_name || meta.name || cached?.full_name || "").trim(),
    location: validMetaLoc || cachedLoc,
    bio: (meta.bio || cached?.bio || "").trim(),
    interests: metaInterests || cachedInterests,
    availability: metaAvailability || cachedAvailability,
  };
};

/**
 * Dispatches a global event to open the Profile Completion Modal anywhere in the app.
 */
export const openProfileCompletionModal = (reason?: string) => {
  window.dispatchEvent(
    new CustomEvent("outgo-open-profile-completion", {
      detail: { reason: reason || "Please complete your profile to unlock this feature." },
    })
  );
};

/**
 * Consumes and returns the pending gated action callback once profile completion succeeds.
 */
export const consumePendingContinuation = (): PendingContinuation | null => {
  const pending = pendingContinuation;
  pendingContinuation = null;
  return pending;
};

/**
 * Clears any pending continuation (e.g. if the user postpones profile setup).
 */
export const clearPendingContinuation = () => {
  pendingContinuation = null;
};

/**
 * Validates whether the user can perform a key action.
 * If not authenticated or profile is incomplete, alerts the user, stores the
 * action for automatic continuation, and opens the profile completion modal.
 */
export const requireCompleteProfile = async (
  actionDescription: string,
  onComplete: () => void
): Promise<boolean> => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    const cached = getCachedUserProfile(user?.id);
    const profile = user ? mergeUserProfile(user, cached) : cached;

    if (!user && !profile) {
      toast.error("Sign in required", {
        description: `Please sign in and complete your profile to ${actionDescription}.`,
      });
      return false;
    }

    if (!isProfileComplete(profile)) {
      const missing = getProfileMissingFields(profile);
      pendingContinuation = {
        actionDescription,
        onContinue: onComplete,
      };
      toast.warning("Profile completion required", {
        description: `Please finish setting up your ${missing.slice(0, 2).join(" & ")} to continue and ${actionDescription}.`,
        duration: 5000,
      });
      openProfileCompletionModal(`Complete your profile to ${actionDescription}.`);
      return false;
    }

    onComplete();
    return true;
  } catch (err) {
    console.warn("Profile check error:", err);
    onComplete();
    return true;
  }
};
