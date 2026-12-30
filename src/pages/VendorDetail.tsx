import { useEffect, useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAdminStatus } from "@/hooks/useAdminStatus";
import { moderateContent } from "@/utils/moderation";
import {
  calculateFeeBreakdown,
  formatMoney,
  getPlatformFeeConfig,
  recordInteractionAndTransaction,
} from "@/lib/payments";
import PaymentCheckoutModal from "@/components/modals/PaymentCheckoutModal";
import ReportModal from "@/components/modals/ReportModal";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Flag,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Send,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

interface VendorRecord {
  id: string;
  owner_id?: string | null;
  business_name: string;
  business_type?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  operating_hours?: string | null;
  services?: string[] | null;
  description?: string | null;
  website?: string | null;
  status?: string | null;
  created_at?: string | null;
}

export interface VendorPricingMeta {
  membershipPrice: number;
  currency: "NGN" | "USD";
  planName?: string;
}

export function readVendorPricingMeta(vendorId: string): VendorPricingMeta {
  const config = getPlatformFeeConfig();
  const fallbackPrice = config.currency === "NGN" ? 25000 : 45;
  try {
    const raw = localStorage.getItem("outgo_vendor_pricing_meta");
    if (!raw) return { membershipPrice: fallbackPrice, currency: config.currency, planName: "Monthly All-Access" };
    const parsed = JSON.parse(raw) as Record<string, any>;
    const entry = parsed?.[vendorId];
    if (typeof entry === "number" && entry > 0) {
      return { membershipPrice: entry, currency: config.currency, planName: "Monthly All-Access" };
    }
    if (entry && typeof entry === "object") {
      const price = Number(entry.membershipPrice ?? entry.monthlyPrice ?? entry.price ?? fallbackPrice);
      const currency = entry.currency === "USD" || entry.currency === "NGN" ? entry.currency : config.currency;
      return {
        membershipPrice: Number.isFinite(price) && price > 0 ? price : fallbackPrice,
        currency,
        planName: entry.planName || "Monthly All-Access",
      };
    }
  } catch {
    // Ignore storage read error
  }
  return { membershipPrice: fallbackPrice, currency: config.currency, planName: "Monthly All-Access" };
}

export function saveVendorPricingMeta(vendorId: string, meta: VendorPricingMeta) {
  try {
    const raw = localStorage.getItem("outgo_vendor_pricing_meta");
    const parsed = raw ? (JSON.parse(raw) as Record<string, any>) : {};
    parsed[vendorId] = meta;
    localStorage.setItem("outgo_vendor_pricing_meta", JSON.stringify(parsed));
  } catch {
    // Ignore storage write error
  }
}

export default function VendorDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isSuspended } = useAdminStatus();

  const [vendor, setVendor] = useState<VendorRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedService, setSelectedService] = useState<string>("");
  const [inquiryMessage, setInquiryMessage] = useState("");
  const [sendingInquiry, setSendingInquiry] = useState(false);
  const [inquirySent, setInquirySent] = useState(false);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [membershipActive, setMembershipActive] = useState(false);
  const [lastReceiptRef, setLastReceiptRef] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!id) {
        setLoading(false);
        return;
      }
      setLoading(true);
      const { data, error } = await supabase
        .from("vendors")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (!mounted) return;
      if (error || !data) {
        setVendor(null);
      } else {
        setVendor(data as VendorRecord);
        const firstService = Array.isArray(data.services) && data.services.length > 0 ? data.services[0] : "";
        setSelectedService(firstService);
      }
      setLoading(false);
    };
    load();
    return () => {
      mounted = false;
    };
  }, [id]);

  const pricing = useMemo(() => (id ? readVendorPricingMeta(id) : { membershipPrice: 25000, currency: "NGN" as const }), [id]);
  const feeBreakdown = useMemo(
    () => calculateFeeBreakdown(pricing.membershipPrice, "gym_membership"),
    [pricing.membershipPrice]
  );

  const handleOpenCheckout = () => {
    if (!user) {
      toast.info("Sign in to join this partner gym and activate your membership.");
      navigate("/login");
      return;
    }
    if (isSuspended) {
      toast.error("Your account is currently suspended pending admin review.");
      return;
    }
    if (vendor?.status === "suspended") {
      toast.error("This vendor listing is currently paused by moderation.");
      return;
    }
    setCheckoutOpen(true);
  };

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor) return;
    if (!user) {
      toast.info("Please sign in to send an inquiry to this studio.");
      navigate("/login");
      return;
    }
    if (isSuspended) {
      toast.error("Your account is suspended and cannot send inquiries.");
      return;
    }
    const trimmed = inquiryMessage.trim();
    if (trimmed.length < 10) {
      toast.error("Please enter at least 10 characters describing your inquiry.");
      return;
    }

    const moderation = moderateContent(trimmed);
    if (!moderation.allowed) {
      toast.error(moderation.reason || "Your inquiry contains prohibited or unsafe content.");
      return;
    }

    setSendingInquiry(true);
    try {
      const detailSummary = selectedService
        ? `Service: ${selectedService} — ${trimmed}`
        : trimmed;

      await recordInteractionAndTransaction({
        scope: "vendor",
        targetId: vendor.id,
        targetTitle: vendor.business_name,
        interactionType: "inquiry",
        ownerUserId: vendor.owner_id || undefined,
        ownerName: vendor.business_name,
        details: detailSummary,
      });

      setInquirySent(true);
      setInquiryMessage("");
      toast.success(`Inquiry sent directly to ${vendor.business_name}.`);
    } catch {
      toast.error("Could not send inquiry right now. Please try again.");
    } finally {
      setSendingInquiry(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="flex flex-col items-center gap-3 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            <p className="text-sm font-medium">Loading studio details...</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (!vendor) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center px-4 py-20">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center mx-auto">
              <Building2 className="w-6 h-6 text-slate-500" />
            </div>
            <h1 className="text-xl font-semibold text-slate-950">Partner Studio Not Found</h1>
            <p className="text-sm text-slate-600">
              This venue may have been removed or is not yet publicly listed.
            </p>
            <Button asChild className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl">
              <Link to="/vendors">Browse All Partner Gyms</Link>
            </Button>
          </div>
        </div>
      </Layout>
    );
  }

  const services = Array.isArray(vendor.services) ? vendor.services : [];
  const statusLabel =
    vendor.status === "active"
      ? "Verified Partner"
      : vendor.status === "suspended"
      ? "Suspended"
      : "Pending Review";

  return (
    <Layout>
      <div className="bg-slate-50/70 min-h-screen py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto w-full">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="ghost" size="sm" className="text-slate-600 hover:text-slate-950 -ml-2">
            <Link to="/vendors">
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              Back to Partner Studios
            </Link>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setReportOpen(true)}
            className="text-slate-600 hover:text-red-600 hover:border-red-200 rounded-lg text-xs"
          >
            <Flag className="w-3.5 h-3.5 mr-1.5" />
            Report Studio
          </Button>
        </div>

        {vendor.status === "suspended" && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-3 text-red-900">
            <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold">Listing Temporarily Paused</p>
              <p className="text-red-700">
                This studio is under review by OutGo Trust & Safety. New bookings are disabled.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* Left 2 Columns: Studio Info & Inquiry Form */}
          <div className="lg:col-span-2 space-y-6 min-w-0">
            <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-6 sm:p-8 text-white">
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <Badge className="bg-white/15 hover:bg-white/20 text-white border-0 text-xs">
                    {vendor.business_type || "Fitness Studio"}
                  </Badge>
                  <Badge
                    className={
                      vendor.status === "active"
                        ? "bg-emerald-500/20 text-emerald-200 border-0 text-xs"
                        : vendor.status === "suspended"
                        ? "bg-red-500/20 text-red-200 border-0 text-xs"
                        : "bg-amber-500/20 text-amber-200 border-0 text-xs"
                    }
                  >
                    {vendor.status === "active" && <CheckCircle2 className="w-3 h-3 mr-1" />}
                    {statusLabel}
                  </Badge>
                </div>

                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight break-words">
                  {vendor.business_name}
                </h1>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 text-sm text-slate-300">
                  {(vendor.city || vendor.address) && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-blue-300 shrink-0" />
                      <span>{[vendor.address, vendor.city].filter(Boolean).join(", ")}</span>
                    </span>
                  )}
                  {vendor.operating_hours && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-blue-300 shrink-0" />
                      <span>{vendor.operating_hours}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <div>
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    About This Partner
                  </h2>
                  <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                    {vendor.description || "Partner gym & movement studio connected through the OutGo network."}
                  </p>
                </div>

                {services.length > 0 && (
                  <div>
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-3">
                      Services & Facilities
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {services.map((service) => (
                        <span
                          key={service}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-sm font-medium border border-slate-200/70"
                        >
                          {service}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                  {vendor.phone && (
                    <div className="flex items-center gap-2 text-slate-600 min-w-0">
                      <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="truncate">{vendor.phone}</span>
                    </div>
                  )}
                  {vendor.email && (
                    <div className="flex items-center gap-2 text-slate-600 min-w-0">
                      <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="truncate">{vendor.email}</span>
                    </div>
                  )}
                  {vendor.website && (
                    <a
                      href={vendor.website.startsWith("http") ? vendor.website : `https://${vendor.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-blue-600 hover:underline min-w-0"
                    >
                      <Globe className="w-4 h-4 shrink-0" />
                      <span className="truncate">Visit Website</span>
                    </a>
                  )}
                </div>
              </div>
            </section>

            {/* Inquiry & Intro Session Form */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">Send a Service Inquiry</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Ask about schedule availability, class packs, or facility tours. Your message goes straight to the studio dashboard.
                </p>
              </div>

              {inquirySent ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-emerald-950">Inquiry delivered</p>
                    <p className="text-xs text-emerald-800">
                      {vendor.business_name} has received your request in their Vendor Portal and notifications.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setInquirySent(false)}
                      className="h-8 text-xs bg-white"
                    >
                      Send another message
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSendInquiry} className="space-y-4">
                  {services.length > 0 && (
                    <div className="space-y-2">
                      <Label htmlFor="service-select">Service Interested In</Label>
                      <Select value={selectedService} onValueChange={setSelectedService}>
                        <SelectTrigger id="service-select" className="rounded-xl">
                          <SelectValue placeholder="Choose a service" />
                        </SelectTrigger>
                        <SelectContent>
                          {services.map((service) => (
                            <SelectItem key={service} value={service}>
                              {service}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="inquiry-message">Message to Studio</Label>
                    <Textarea
                      id="inquiry-message"
                      rows={4}
                      value={inquiryMessage}
                      onChange={(e) => setInquiryMessage(e.target.value)}
                      placeholder="Share your goals, preferred days/times, or questions about coaching and facilities..."
                      className="rounded-xl resize-none"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-slate-400">
                      Protected by OutGo messaging safety checks.
                    </p>
                    <Button
                      type="submit"
                      disabled={sendingInquiry}
                      className="bg-slate-900 hover:bg-slate-800 text-white rounded-xl"
                    >
                      {sendingInquiry ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4 mr-2" />
                      )}
                      Send Inquiry
                    </Button>
                  </div>
                </form>
              )}
            </section>
          </div>

          {/* Right Column: Membership Checkout Card */}
          <aside className="lg:col-span-1 space-y-5 min-w-0">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 sticky top-24">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                    Gym Membership
                  </p>
                  <h2 className="text-lg font-semibold text-slate-950 mt-0.5">
                    {pricing.planName || "Monthly All-Access"}
                  </h2>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-slate-950 tabular-nums">
                    {formatMoney(pricing.membershipPrice, pricing.currency)}
                  </p>
                  <p className="text-xs text-slate-500">per month</p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span>Member Checkout Total</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatMoney(feeBreakdown.grossAmount, pricing.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>OutGo Platform Fee ({feeBreakdown.feePercent}%)</span>
                  <span className="text-slate-700 tabular-nums">
                    -{formatMoney(feeBreakdown.platformFeeAmount, pricing.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                  <span className="font-medium text-slate-700">Net Partner Payout</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    {formatMoney(feeBreakdown.netPayout, pricing.currency)}
                  </span>
                </div>
              </div>

              {user?.id && vendor.owner_id && user.id === vendor.owner_id ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5 text-xs text-blue-950">
                    <p className="font-semibold">You manage this studio listing</p>
                    <p className="text-blue-800 mt-1">
                      Track member inquiries, gym memberships, and monthly payout settlements in your Vendor Portal.
                    </p>
                  </div>
                  <Button asChild className="w-full h-11 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-medium">
                    <Link to="/vendor-dashboard">Open Vendor Portal</Link>
                  </Button>
                </div>
              ) : membershipActive ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Membership Active
                  </div>
                  <p className="text-xs text-emerald-700">
                    Your booking and receipt were recorded with {vendor.business_name}.
                  </p>
                  {lastReceiptRef && (
                    <p className="text-[11px] font-mono text-emerald-700 pt-1">
                      Ref: {lastReceiptRef}
                    </p>
                  )}
                </div>
              ) : (
                <Button
                  type="button"
                  onClick={handleOpenCheckout}
                  disabled={vendor.status === "suspended"}
                  className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium"
                >
                  <CreditCard className="w-4 h-4 mr-2" />
                  Join Membership & Pay
                </Button>
              )}

              <div className="flex items-center gap-2 text-xs text-slate-500 pt-1">
                <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  Verified OutGo checkouts notify the partner studio instantly.
                </span>
              </div>
            </div>
          </aside>
        </div>
        </div>
      </div>

      <PaymentCheckoutModal
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        itemTitle={`${vendor.business_name} — ${pricing.planName || "Monthly Membership"}`}
        itemSubtitle={selectedService ? `Primary interest: ${selectedService}` : vendor.city || undefined}
        kind="gym_membership"
        grossAmount={pricing.membershipPrice}
        recipientName={vendor.business_name}
        onSuccess={async (tx) => {
          try {
            await recordInteractionAndTransaction({
              scope: "vendor",
              targetId: vendor.id,
              targetTitle: `${vendor.business_name} — Monthly Membership`,
              interactionType: "membership_purchase",
              ownerUserId: vendor.owner_id || undefined,
              ownerName: vendor.business_name,
              details: `Monthly gym membership (${selectedService || "Full Access"})`,
              payment: {
                reference: tx.reference,
                grossAmount: tx.grossAmount,
                feePercent: tx.feePercent,
                platformFeeAmount: tx.platformFeeAmount,
                netPayout: tx.netPayout,
                currency: tx.currency,
                gateway: tx.gateway,
              },
            });
            setMembershipActive(true);
            setLastReceiptRef(tx.reference);
            toast.success("Membership payment confirmed! Partner studio notified.");
          } catch {
            toast.error("Payment succeeded, but logging the interaction failed.");
          }
        }}
      />

      <ReportModal
        open={reportOpen}
        onOpenChange={setReportOpen}
        targetType="vendor"
        targetId={vendor.id}
        targetName={vendor.business_name}
        targetUserId={vendor.owner_id || undefined}
        context={`Vendor studio listing: ${vendor.business_name} (${vendor.city || "Unknown city"})`}
      />
    </Layout>
  );
}
