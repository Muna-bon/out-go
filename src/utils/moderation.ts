import { supabase } from "@/integrations/supabase/client";

const PRIMARY_ADMIN_ID = "aa232698-be03-477f-8399-6917238989cb";
const PRIMARY_ADMIN_EMAIL = "maimunahussaini66@gmail.com";

export type SafetySeverity = "clean" | "warning" | "blocked";

export interface ModerationResult {
  allowed: boolean;
  flagged: boolean;
  severity: SafetySeverity;
  category?: string;
  reason?: string;
  matchedRules?: string[];
}

export interface SafetyQueueItem {
  id: string;
  kind: "flag" | "report";
  createdAt: string;
  status: "pending" | "warned" | "suspended" | "dismissed";
  targetType: "user" | "activity" | "vendor" | "message";
  targetId: string;
  targetName: string;
  targetUserId?: string;
  category: string;
  details: string;
  context: string;
  reporterId?: string;
  reporterName?: string;
  notificationId?: string;
}

const REPORT_TAG = "[OUTGO_SAFETY_V1]";
const RESOLVED_STORAGE_KEY = "outgo_moderation_resolved_ids";
const LOCAL_SAFETY_KEY = "outgo_moderation_local_queue";

// Comprehensive pattern rules preventing sexual solicitation, harassment/threats, and sensitive data scams
const SAFETY_RULES: Array<{
  category: string;
  severity: "blocked" | "warning";
  reason: string;
  patterns: RegExp[];
}> = [
  {
    category: "Sexual / Inappropriate Solicitation",
    severity: "blocked",
    reason: "Explicit sexual content or romantic/adult solicitation violates OutGo's fitness community standards.",
    patterns: [
      /\b(sex(?:ual|ting)?|nude(?:s)?|naked|hook\s*up|one\s*night\s*stand|fwb|friends\s*with\s*benefits|sugar\s*(?:daddy|mommy|baby)|escort|onlyfans|porn|xxx|dick|pussy|boobs|horny|erotic|blowjob|handjob)\b/i,
      /\bsend\s*(?:me\s*)?(?:pics|nudes|photos)\s*(?:of\s*your\s*body|naked)\b/i,
    ],
  },
  {
    category: "Harassment, Hate Speech or Threats",
    severity: "blocked",
    reason: "Harassment, hate speech, intimidation, or violent threats are strictly prohibited.",
    patterns: [
      /\b(kill\s*you|murder\s*you|hurt\s*you|rape|assault|blackmail|extort|stalk\s*you|die\s*bitch)\b/i,
      /\b(nigger|faggot|retard|whore|slut|cunt|kys)\b/i,
    ],
  },
  {
    category: "Financial Scam / Sensitive Info Request",
    severity: "blocked",
    reason: "Do not solicit private financial credentials, OTP codes, BVN, card numbers, or direct off-platform wire transfers.",
    patterns: [
      /\b(send\s*(?:me\s*)?(?:your\s*)?(?:bvn|nin|ssn|pin|otp|cvv|atm\s*pin|bank\s*password|card\s*details))\b/i,
      /\b(?:\d{4}[-\s]?){3}\d{4}\b/, // Credit card number pattern
      /\b\d{3}-\d{2}-\d{4}\b/, // SSN pattern
      /\b(crypto\s*doubl(?:e|ing)|whatsapp\s*investment|quick\s*cash\s*flip|wire\s*transfer\s*outside)\b/i,
    ],
  },
  {
    category: "Potentially Inappropriate Language",
    severity: "warning",
    reason: "Please keep conversations respectful and focused on fitness and community activities.",
    patterns: [
      /\b(fuck\s*(?:you|off)|shithead|asshole|bitch|motherfucker|bastard|stupid\s*idiot)\b/i,
    ],
  },
];

export function moderateContent(text: string): ModerationResult {
  const input = (text || "").trim();
  if (!input) {
    return { allowed: true, flagged: false, severity: "clean" };
  }

  for (const rule of SAFETY_RULES) {
    for (const pattern of rule.patterns) {
      if (pattern.test(input)) {
        return {
          allowed: rule.severity !== "blocked",
          flagged: true,
          severity: rule.severity,
          category: rule.category,
          reason: rule.reason,
          matchedRules: [rule.category],
        };
      }
    }
  }

  return { allowed: true, flagged: false, severity: "clean" };
}

async function getAdminRecipientIds(): Promise<string[]> {
  try {
    const { data } = await supabase
      .from("profiles")
      .select("id, email, role")
      .or(`email.eq.${PRIMARY_ADMIN_EMAIL},role.in.(admin,super_admin)`);

    const ids = (data || []).map((r: any) => r.id).filter(Boolean);
    if (ids.length > 0) return Array.from(new Set(ids));
  } catch {}
  return [PRIMARY_ADMIN_ID];
}

function appendLocalSafetyQueue(item: SafetyQueueItem) {
  try {
    const existing = JSON.parse(localStorage.getItem(LOCAL_SAFETY_KEY) || "[]");
    localStorage.setItem(LOCAL_SAFETY_KEY, JSON.stringify([item, ...existing].slice(0, 100)));
  } catch {}
}

export async function logSafetyFlag(params: {
  context: string;
  content: string;
  category: string;
  targetType?: "user" | "activity" | "vendor" | "message";
  targetId?: string;
}) {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const senderName =
      user?.user_metadata?.full_name ||
      user?.user_metadata?.name ||
      user?.email ||
      "Member";

    const payload: SafetyQueueItem = {
      id: `flag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: "flag",
      createdAt: new Date().toISOString(),
      status: "pending",
      targetType: params.targetType || "message",
      targetId: params.targetId || user?.id || "unknown",
      targetName: senderName,
      targetUserId: user?.id,
      category: params.category,
      details: `Auto-flagged in ${params.context}: "${params.content.slice(0, 180)}"`,
      context: params.context,
      reporterId: "system",
      reporterName: "OutGo Safety Filter",
    };

    appendLocalSafetyQueue(payload);

    const adminIds = await getAdminRecipientIds();
    await Promise.all(
      adminIds.map((adminId) =>
        supabase.from("notifications").insert({
          user_id: adminId,
          type: "system",
          title: `Safety Flag: ${params.category}`,
          message: `${REPORT_TAG}${JSON.stringify(payload)}`,
          link: "/admin/moderation",
          read: false,
        })
      )
    );
  } catch (err) {
    console.warn("Safety flag logging warning:", err);
  }
}

export async function submitUserReport(params: {
  targetType: "user" | "activity" | "vendor" | "message";
  targetId: string;
  targetName: string;
  targetUserId?: string;
  category: string;
  details: string;
  context: string;
}) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const reporterName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    "OutGo Member";

  const payload: SafetyQueueItem = {
    id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: "report",
    createdAt: new Date().toISOString(),
    status: "pending",
    targetType: params.targetType,
    targetId: params.targetId,
    targetName: params.targetName,
    targetUserId: params.targetUserId,
    category: params.category,
    details: params.details.trim(),
    context: params.context,
    reporterId: user?.id,
    reporterName,
  };

  appendLocalSafetyQueue(payload);

  const adminIds = await getAdminRecipientIds();
  await Promise.all(
    adminIds.map((adminId) =>
      supabase.from("notifications").insert({
        user_id: adminId,
        type: "system",
        title: `New ${params.targetType} report: ${params.targetName}`,
        message: `${REPORT_TAG}${JSON.stringify(payload)}`,
        link: "/admin/moderation",
        read: false,
      })
    )
  );

  return payload;
}

export async function fetchAdminModerationQueue(): Promise<SafetyQueueItem[]> {
  const mapById = new Map<string, SafetyQueueItem>();
  let resolvedMap: Record<string, string> = {};

  try {
    resolvedMap = JSON.parse(localStorage.getItem(RESOLVED_STORAGE_KEY) || "{}");
  } catch {}

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: rows } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .ilike("message", `${REPORT_TAG}%`)
        .order("created_at", { ascending: false })
        .limit(100);

      (rows || []).forEach((row: any) => {
        try {
          const jsonStr = (row.message || "").slice(REPORT_TAG.length);
          const parsed = JSON.parse(jsonStr) as SafetyQueueItem;
          const storedStatus = resolvedMap[parsed.id] || resolvedMap[row.id];
          parsed.notificationId = row.id;
          parsed.status = (storedStatus as any) || (row.read ? "dismissed" : parsed.status);
          mapById.set(parsed.id, parsed);
        } catch {}
      });
    }
  } catch {}

  try {
    const localItems = JSON.parse(localStorage.getItem(LOCAL_SAFETY_KEY) || "[]");
    if (Array.isArray(localItems)) {
      localItems.forEach((item: SafetyQueueItem) => {
        if (!mapById.has(item.id)) {
          const storedStatus = resolvedMap[item.id];
          if (storedStatus) item.status = storedStatus as any;
          mapById.set(item.id, item);
        }
      });
    }
  } catch {}

  return Array.from(mapById.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function resolveSafetyItem(
  item: SafetyQueueItem,
  action: "warned" | "suspended" | "dismissed" | "reinstated",
  adminNote?: string
) {
  // Update target user's status / send warning notification
  const targetUid = item.targetUserId || (item.targetType === "user" ? item.targetId : undefined);

  if (targetUid && /^[0-9a-f]{8}-/i.test(targetUid)) {
    if (action === "suspended") {
      await supabase.from("profiles").update({ role: "suspended" }).eq("id", targetUid);
      await supabase.from("notifications").insert({
        user_id: targetUid,
        type: "system",
        title: "Account Suspended by OutGo Safety Team",
        message:
          adminNote?.trim() ||
          `Your account access has been restricted following a review for: ${item.category}.`,
        link: "/settings",
        read: false,
      });
    } else if (action === "warned") {
      await supabase.from("notifications").insert({
        user_id: targetUid,
        type: "system",
        title: "Official Community Safety Warning",
        message:
          adminNote?.trim() ||
          `Please review OutGo's community rules. Your recent interaction was flagged for: ${item.category}. Repeated violations lead to suspension.`,
        link: "/settings",
        read: false,
      });
    } else if (action === "reinstated") {
      await supabase.from("profiles").update({ role: "user" }).eq("id", targetUid);
      await supabase.from("notifications").insert({
        user_id: targetUid,
        type: "system",
        title: "Account Reinstated",
        message: "Your OutGo account access has been restored. Thank you for keeping our community safe.",
        link: "/profile",
        read: false,
      });
    }
  }

  // Mark notification read & cache status
  if (item.notificationId) {
    try {
      await supabase.from("notifications").update({ read: true }).eq("id", item.notificationId);
    } catch {}
  }

  const nextStatus = action === "reinstated" ? "dismissed" : action;
  try {
    const resolved = JSON.parse(localStorage.getItem(RESOLVED_STORAGE_KEY) || "{}");
    resolved[item.id] = nextStatus;
    if (item.notificationId) resolved[item.notificationId] = nextStatus;
    localStorage.setItem(RESOLVED_STORAGE_KEY, JSON.stringify(resolved));
  } catch {}
}

export const SAFETY_TAG_PREFIX = REPORT_TAG;
