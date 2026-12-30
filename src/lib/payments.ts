import { supabase } from "@/integrations/supabase/client";

const PRIMARY_ADMIN_ID = "aa232698-be03-477f-8399-6917238989cb";
const PRIMARY_ADMIN_EMAIL = "maimunahussaini66@gmail.com";

export const INTERACTION_TAG_PREFIX = "[OUTGO_INTERACTION_V1]";
export const TX_TAG_PREFIX = "[OUTGO_TX_V1]";
const FEE_SETTINGS_KEY = "outgo_platform_fee_settings";
const LOCAL_TX_KEY = "outgo_platform_transactions";
const LOCAL_INTERACTIONS_KEY = "outgo_local_interactions";

export type CurrencyCode = "NGN" | "USD";

export interface PlatformFeeConfig {
  activityFeePercent: number;
  membershipFeePercent: number;
  currency: CurrencyCode;
  paystackPublicKey: string;
  autoApproveVendors?: boolean;
}

export interface FeeBreakdown {
  grossAmount: number;
  feePercent: number;
  platformFeeAmount: number;
  estimatedGatewayFee: number;
  platformNetAfterGateway: number;
  recipientNetPayout: number;
  currency: CurrencyCode;
}

export interface PaymentTransactionRecord {
  id: string;
  reference: string;
  kind: "activity_ticket" | "gym_membership" | "vendor_service";
  itemId: string;
  itemTitle: string;
  grossAmount: number;
  feePercent: number;
  platformFeeAmount: number;
  netPayout: number;
  currency: CurrencyCode;
  gateway: "paystack_test" | "outgo_sandbox";
  buyerId?: string;
  buyerName: string;
  buyerEmail?: string;
  recipientUserId?: string;
  recipientName: string;
  status: "succeeded";
  createdAt: string;
}

export interface ServiceOrActivityInteraction {
  id: string;
  scope: "activity" | "vendor";
  targetId: string;
  targetTitle: string;
  interactionType: "rsvp" | "paid_booking" | "membership_purchase" | "inquiry";
  actorId?: string;
  actorName: string;
  actorEmail?: string;
  ownerUserId?: string;
  details: string;
  amountPaid?: number;
  platformFeePercent?: number;
  platformFeeAmount?: number;
  netPayout?: number;
  currency?: CurrencyCode;
  createdAt: string;
}

export function sanitizePaystackKey(raw?: string | null): string {
  if (!raw) return "";
  return raw.trim().replace(/^["']|["']$/g, "").replace(/\s+/g, "");
}

export function isValidPaystackPublicKey(raw?: string | null): boolean {
  const clean = sanitizePaystackKey(raw);
  return /^pk_(test|live)_[A-Za-z0-9]{10,}$/i.test(clean);
}

export function getPlatformFeeConfig(): PlatformFeeConfig {
  const envKey = sanitizePaystackKey(import.meta.env.VITE_PAYSTACK_PUBLIC_KEY || "");
  try {
    const raw = localStorage.getItem(FEE_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const localKey = sanitizePaystackKey(parsed.paystackPublicKey || "");
      return {
        // Default 5% sustainable platform rate (can be toggled to 2% in Admin Settings anytime)
        activityFeePercent: Number(parsed.activityFeePercent ?? 5),
        membershipFeePercent: Number(parsed.membershipFeePercent ?? 5),
        currency: (parsed.currency as CurrencyCode) || "NGN",
        paystackPublicKey: localKey || envKey,
        autoApproveVendors: Boolean(parsed.autoApproveVendors),
      };
    }
  } catch {}
  return {
    activityFeePercent: 5,
    membershipFeePercent: 5,
    currency: "NGN",
    paystackPublicKey: envKey,
  };
}

export function savePlatformFeeConfig(config: PlatformFeeConfig) {
  const cleanConfig: PlatformFeeConfig = {
    ...config,
    paystackPublicKey: sanitizePaystackKey(config.paystackPublicKey),
  };
  localStorage.setItem(FEE_SETTINGS_KEY, JSON.stringify(cleanConfig));
  window.dispatchEvent(new Event("outgo-fee-config-updated"));
}

export function formatMoney(amount: number, currency: CurrencyCode = "NGN"): string {
  if (currency === "USD") {
    return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `₦${amount.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function calculateFeeBreakdown(
  grossAmount: number,
  kind: "activity_ticket" | "gym_membership" | "vendor_service",
  overridePercent?: number
): FeeBreakdown {
  const cfg = getPlatformFeeConfig();
  const feePercent =
    overridePercent !== undefined
      ? overridePercent
      : kind === "activity_ticket"
        ? cfg.activityFeePercent
        : cfg.membershipFeePercent;

  const platformFeeAmount = Number(((grossAmount * feePercent) / 100).toFixed(2));
  const recipientNetPayout = Number((grossAmount - platformFeeAmount).toFixed(2));

  // Estimate Paystack Nigeria fee (1.5% + ₦100 waived under ₦2500) or Stripe (2.9% + $0.30)
  let estimatedGatewayFee = 0;
  if (cfg.currency === "NGN") {
    estimatedGatewayFee =
      grossAmount > 0 ? Number((grossAmount * 0.015 + (grossAmount >= 2500 ? 100 : 0)).toFixed(2)) : 0;
  } else {
    estimatedGatewayFee = grossAmount > 0 ? Number((grossAmount * 0.029 + 0.3).toFixed(2)) : 0;
  }

  const platformNetAfterGateway = Number((platformFeeAmount - estimatedGatewayFee).toFixed(2));

  return {
    grossAmount,
    feePercent,
    platformFeeAmount,
    estimatedGatewayFee,
    platformNetAfterGateway,
    recipientNetPayout,
    currency: cfg.currency,
  };
}

async function getAdminRecipientIds(): Promise<string[]> {
  try {
    const { data } = await supabase
      .from("profiles")
      .select("id")
      .or(`email.eq.${PRIMARY_ADMIN_EMAIL},role.in.(admin,super_admin)`);
    const ids = (data || []).map((r: any) => r.id).filter(Boolean);
    if (ids.length > 0) return Array.from(new Set(ids));
  } catch {}
  return [PRIMARY_ADMIN_ID];
}

export async function recordInteractionAndTransaction(params: {
  scope: "activity" | "vendor";
  targetId: string;
  targetTitle: string;
  interactionType: ServiceOrActivityInteraction["interactionType"];
  ownerUserId?: string;
  ownerName?: string;
  details: string;
  payment?: {
    reference: string;
    grossAmount: number;
    feePercent: number;
    platformFeeAmount: number;
    netPayout: number;
    currency: CurrencyCode;
    gateway: "paystack_test" | "outgo_sandbox";
  };
}) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const actorName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "OutGo Member";

  const now = new Date().toISOString();

  const interaction: ServiceOrActivityInteraction = {
    id: `int-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    scope: params.scope,
    targetId: params.targetId,
    targetTitle: params.targetTitle,
    interactionType: params.interactionType,
    actorId: user?.id,
    actorName,
    actorEmail: user?.email || undefined,
    ownerUserId: params.ownerUserId,
    details: params.details,
    amountPaid: params.payment?.grossAmount,
    platformFeePercent: params.payment?.feePercent,
    platformFeeAmount: params.payment?.platformFeeAmount,
    netPayout: params.payment?.netPayout,
    currency: params.payment?.currency,
    createdAt: now,
  };

  try {
    const existing = JSON.parse(localStorage.getItem(LOCAL_INTERACTIONS_KEY) || "[]");
    localStorage.setItem(LOCAL_INTERACTIONS_KEY, JSON.stringify([interaction, ...existing].slice(0, 200)));
  } catch {}

  // Deliver live interaction details to the Vendor owner or Activity creator
  if (params.ownerUserId && /^[0-9a-f]{8}-/i.test(params.ownerUserId)) {
    try {
      await supabase.from("notifications").insert({
        user_id: params.ownerUserId,
        type: params.scope === "vendor" ? "pairing" : "activity",
        title:
          params.scope === "vendor"
            ? `New Service Interaction: ${params.targetTitle}`
            : `New Activity Participant: ${actorName}`,
        message: `${INTERACTION_TAG_PREFIX}${JSON.stringify(interaction)}`,
        link: params.scope === "vendor" ? "/vendor-dashboard" : "/my-activities",
        read: false,
      });
    } catch {}
  }

  // Record payment transaction for Admin financial ledger
  if (params.payment) {
    const tx: PaymentTransactionRecord = {
      id: `tx-${Date.now()}`,
      reference: params.payment.reference,
      kind:
        params.interactionType === "membership_purchase"
          ? "gym_membership"
          : params.scope === "vendor"
            ? "vendor_service"
            : "activity_ticket",
      itemId: params.targetId,
      itemTitle: params.targetTitle,
      grossAmount: params.payment.grossAmount,
      feePercent: params.payment.feePercent,
      platformFeeAmount: params.payment.platformFeeAmount,
      netPayout: params.payment.netPayout,
      currency: params.payment.currency,
      gateway: params.payment.gateway,
      buyerId: user?.id,
      buyerName: actorName,
      buyerEmail: user?.email || undefined,
      recipientUserId: params.ownerUserId,
      recipientName: params.ownerName || (params.scope === "vendor" ? "Partner Gym" : "Activity Host"),
      status: "succeeded",
      createdAt: now,
    };

    try {
      const existingTx = JSON.parse(localStorage.getItem(LOCAL_TX_KEY) || "[]");
      localStorage.setItem(LOCAL_TX_KEY, JSON.stringify([tx, ...existingTx].slice(0, 200)));
    } catch {}

    const adminIds = await getAdminRecipientIds();
    await Promise.all(
      adminIds.map((adminId) =>
        supabase.from("notifications").insert({
          user_id: adminId,
          type: "system",
          title: `Payment Received (${params.payment!.feePercent}% fee): ${params.targetTitle}`,
          message: `${TX_TAG_PREFIX}${JSON.stringify(tx)}`,
          link: "/admin/revenue",
          read: false,
        })
      )
    );
  }

  return interaction;
}

export async function fetchOwnerInteractions(scope: "activity" | "vendor"): Promise<ServiceOrActivityInteraction[]> {
  const byId = new Map<string, ServiceOrActivityInteraction>();

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: rows } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .ilike("message", `${INTERACTION_TAG_PREFIX}%`)
        .order("created_at", { ascending: false })
        .limit(100);

      (rows || []).forEach((row: any) => {
        try {
          const parsed = JSON.parse(
            (row.message || "").slice(INTERACTION_TAG_PREFIX.length)
          ) as ServiceOrActivityInteraction;
          if (parsed.scope === scope) {
            byId.set(parsed.id, parsed);
          }
        } catch {}
      });
    }
  } catch {}

  try {
    const localList = JSON.parse(localStorage.getItem(LOCAL_INTERACTIONS_KEY) || "[]");
    if (Array.isArray(localList)) {
      localList.forEach((item: ServiceOrActivityInteraction) => {
        if (item.scope === scope && !byId.has(item.id)) {
          byId.set(item.id, item);
        }
      });
    }
  } catch {}

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function fetchAllAdminTransactions(): Promise<PaymentTransactionRecord[]> {
  const byId = new Map<string, PaymentTransactionRecord>();

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: rows } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .ilike("message", `${TX_TAG_PREFIX}%`)
        .order("created_at", { ascending: false })
        .limit(200);

      (rows || []).forEach((row: any) => {
        try {
          const parsed = JSON.parse(
            (row.message || "").slice(TX_TAG_PREFIX.length)
          ) as PaymentTransactionRecord;
          byId.set(parsed.reference || parsed.id, parsed);
        } catch {}
      });
    }
  } catch {}

  try {
    const localTx = JSON.parse(localStorage.getItem(LOCAL_TX_KEY) || "[]");
    if (Array.isArray(localTx)) {
      localTx.forEach((tx: PaymentTransactionRecord) => {
        const key = tx.reference || tx.id;
        if (!byId.has(key)) {
          byId.set(key, tx);
        }
      });
    }
  } catch {}

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function loadPaystackScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as any).PaystackPop) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[src="https://js.paystack.co/v1/inline.js"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean((window as any).PaystackPop)));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://js.paystack.co/v1/inline.js";
    script.async = true;
    script.onload = () => resolve(Boolean((window as any).PaystackPop));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}
