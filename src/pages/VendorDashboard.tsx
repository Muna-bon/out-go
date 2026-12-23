import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAdminStatus } from "@/hooks/useAdminStatus";
import {
  calculateFeeBreakdown,
  fetchOwnerInteractions,
  formatMoney,
  getPlatformFeeConfig,
  type ServiceOrActivityInteraction,
} from "@/lib/payments";
import { moderateContent } from "@/utils/moderation";
import { readVendorPricingMeta, saveVendorPricingMeta } from "@/pages/VendorDetail";
import ReportModal from "@/components/modals/ReportModal";
import {
  Activity,
  Building2,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Flag,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

interface VendorProfile {
  id: string;
  owner_id: string;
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

export default function VendorDashboard() {
  const { user, isLoading: authLoading } = useAdminStatus();

  const [vendors, setVendors] = useState<VendorProfile[]>([]);
  const [selectedVendorId, setSelectedVendorId] = useState<string>("");
  const [interactions, setInteractions] = useState<ServiceOrActivityInteraction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Editable pricing & listing fields
  const [membershipPrice, setMembershipPrice] = useState<string>("25000");
  const [currency, setCurrency] = useState<"NGN" | "USD">(getPlatformFeeConfig().currency);
  const [planName, setPlanName] = useState<string>("Monthly All-Access");
  const [savingPricing, setSavingPricing] = useState(false);

  const [editBusinessName, setEditBusinessName] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editHours, setEditHours] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editWebsite, setEditWebsite] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editServicesText, setEditServicesText] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [reportTarget, setReportTarget] = useState<{
    id: string;
    name: string;
    userId?: string;
    context: string;
  } | null>(null);

  const loadDashboardData = async (silent = false) => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    else setRefreshing(true);

    try {
      const [{ data: vendorRows }, ownerFeed] = await Promise.all([
        supabase
          .from("vendors")
          .select("*")
          .eq("owner_id", user.id)
          .order("created_at", { ascending: false }),
        fetchOwnerInteractions("vendor"),
      ]);

      const list = (vendorRows || []) as VendorProfile[];
      setVendors(list);
      const activeVendor = list.find((v) => v.id === selectedVendorId) || list[0] || null;
      if (activeVendor && activeVendor.id !== selectedVendorId) {
        setSelectedVendorId(activeVendor.id);
      }

      if (activeVendor) {
        const meta = readVendorPricingMeta(activeVendor.id);
        setMembershipPrice(String(meta.membershipPrice));
        setCurrency(meta.currency);
        setPlanName(meta.planName || "Monthly All-Access");

        setEditBusinessName(activeVendor.business_name || "");
        setEditCity(activeVendor.city || "");
        setEditAddress(activeVendor.address || "");
        setEditHours(activeVendor.operating_hours || "");
        setEditPhone(activeVendor.phone || "");
        setEditWebsite(activeVendor.website || "");
        setEditDescription(activeVendor.description || "");
        setEditServicesText(Array.isArray(activeVendor.services) ? activeVendor.services.join(", ") : "");
      }

      setInteractions(ownerFeed);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      loadDashboardData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user?.id]);

  const currentVendor = useMemo(
    () => vendors.find((v) => v.id === selectedVendorId) || vendors[0] || null,
    [vendors, selectedVendorId]
  );

  useEffect(() => {
    if (!currentVendor) return;
    const meta = readVendorPricingMeta(currentVendor.id);
    setMembershipPrice(String(meta.membershipPrice));
    setCurrency(meta.currency);
    setPlanName(meta.planName || "Monthly All-Access");

    setEditBusinessName(currentVendor.business_name || "");
    setEditCity(currentVendor.city || "");
    setEditAddress(currentVendor.address || "");
    setEditHours(currentVendor.operating_hours || "");
    setEditPhone(currentVendor.phone || "");
    setEditWebsite(currentVendor.website || "");
    setEditDescription(currentVendor.description || "");
    setEditServicesText(Array.isArray(currentVendor.services) ? currentVendor.services.join(", ") : "");
  }, [currentVendor]);

  const vendorInteractions = useMemo(() => {
    if (!currentVendor) return [];
    const matched = interactions.filter(
      (item) => item.targetId === currentVendor.id || item.ownerUserId === user?.id
    );
    return matched;
  }, [interactions, currentVendor, user?.id]);

  const metrics = useMemo(() => {
    const memberships = vendorInteractions.filter((i) => i.interactionType === "membership_purchase");
    const inquiries = vendorInteractions.filter((i) => i.interactionType === "inquiry");
    const grossTotal = memberships.reduce((acc, i) => acc + (i.payment?.grossAmount || 0), 0);
    const feeTotal = memberships.reduce((acc, i) => acc + (i.payment?.platformFeeAmount || 0), 0);
    const netTotal = memberships.reduce((acc, i) => acc + (i.payment?.netPayout || 0), 0);
    const displayCurr = memberships[0]?.payment?.currency || currency;
    return {
      totalInteractions: vendorInteractions.length,
      membershipCount: memberships.length,
      inquiryCount: inquiries.length,
      grossTotal,
      feeTotal,
      netTotal,
      displayCurr,
    };
  }, [vendorInteractions, currency]);

  const numericPrice = Math.max(0, Number(membershipPrice) || 0);
  const previewFee = useMemo(
    () => calculateFeeBreakdown(numericPrice, "gym_membership"),
    [numericPrice]
  );

  const handleSavePricing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentVendor) return;
    if (numericPrice <= 0) {
      toast.error("Please enter a valid monthly membership price greater than 0.");
      return;
    }
    setSavingPricing(true);
    saveVendorPricingMeta(currentVendor.id, {
      membershipPrice: numericPrice,
      currency,
      planName: planName.trim() || "Monthly All-Access",
    });
    setSavingPricing(false);
    toast.success("Membership pricing updated.");
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentVendor) return;
    const mod = moderateContent(`${editBusinessName} ${editDescription} ${editServicesText}`);
    if (!mod.allowed) {
      toast.error(mod.reason || "Listing text violates OutGo content safety policies.");
      return;
    }
    if (!editBusinessName.trim() || !editCity.trim()) {
      toast.error("Business name and city are compulsory.");
      return;
    }
    setSavingProfile(true);
    const servicesList = editServicesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const { error } = await supabase
      .from("vendors")
      .update({
        business_name: editBusinessName.trim(),
        city: editCity.trim(),
        address: editAddress.trim() || null,
        operating_hours: editHours.trim() || null,
        phone: editPhone.trim() || null,
        website: editWebsite.trim() || null,
        description: editDescription.trim() || null,
        services: servicesList,
      })
      .eq("id", currentVendor.id);

    setSavingProfile(false);
    if (error) {
      toast.error("Unable to update vendor details: " + error.message);
    } else {
      toast.success("Partner profile saved.");
      loadDashboardData(true);
    }
  };

  if (authLoading || loading) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="flex flex-col items-center gap-3 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            <p className="text-sm font-medium">Loading Vendor Portal...</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (!user) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center px-4 py-20">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
            <Building2 className="w-10 h-10 text-blue-600 mx-auto" />
            <h1 className="text-xl font-semibold text-slate-950">Sign in to access Vendor Portal</h1>
            <p className="text-sm text-slate-600">
              View gym membership purchases, service inquiries, and payout breakdowns for your listed studios.
            </p>
            <Button asChild className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl w-full">
              <Link to="/login">Sign In</Link>
            </Button>
          </div>
        </div>
      </Layout>
    );
  }

  if (!currentVendor) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center px-4 py-20">
          <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center mx-auto">
              <Building2 className="w-6 h-6 text-blue-600" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-slate-950">List your Gym or Studio on OutGo</h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Reach active local members, collect recurring monthly memberships through integrated checkout, and manage every inquiry in real time.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl">
                <Link to="/vendor-signup">
                  <Plus className="w-4 h-4 mr-1.5" />
                  Register Studio
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-xl">
                <Link to="/vendors">Browse Directory</Link>
              </Button>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="bg-slate-50/70 min-h-screen py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto w-full space-y-6">
        {/* Top Vendor Header */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                Vendor Portal
              </span>
              <Badge
                className={
                  currentVendor.status === "active" || currentVendor.status === "approved"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : currentVendor.status === "suspended"
                    ? "bg-red-50 text-red-700 border-red-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }
              >
                {currentVendor.status === "active" || currentVendor.status === "approved"
                  ? "Live & Active"
                  : currentVendor.status === "suspended"
                  ? "Suspended"
                  : "Pending Admin Approval"}
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 truncate">
              {currentVendor.business_name}
            </h1>
            <p className="text-sm text-slate-500">
              {currentVendor.business_type || "Partner Studio"} · {currentVendor.city || "Location pending"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {vendors.length > 1 && (
              <Select value={currentVendor.id} onValueChange={setSelectedVendorId}>
                <SelectTrigger className="w-[200px] rounded-xl bg-white">
                  <SelectValue placeholder="Switch studio" />
                </SelectTrigger>
                <SelectContent>
                  {vendors.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.business_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => loadDashboardData(true)}
              disabled={refreshing}
              className="rounded-xl"
            >
              <RefreshCw className={`w-4 h-4 mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </Button>

            <Button asChild variant="outline" size="sm" className="rounded-xl">
              <Link to={`/vendors/${currentVendor.id}`}>
                Public Page
                <ExternalLink className="w-3.5 h-3.5 ml-1.5" />
              </Link>
            </Button>
          </div>
        </section>

        {/* Live KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Service Interactions</span>
              <Activity className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-2xl font-bold text-slate-950 tabular-nums">{metrics.totalInteractions}</p>
            <p className="text-xs text-slate-500">
              {metrics.inquiryCount} inquiries · {metrics.membershipCount} checkouts
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Paid Memberships</span>
              <Users className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-slate-950 tabular-nums">{metrics.membershipCount}</p>
            <p className="text-xs text-slate-500">Members enrolled via OutGo</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Gross Volume</span>
              <CreditCard className="w-4 h-4 text-slate-600" />
            </div>
            <p className="text-2xl font-bold text-slate-950 tabular-nums">
              {formatMoney(metrics.grossTotal, metrics.displayCurr)}
            </p>
            <p className="text-xs text-slate-500">
              Fee deducted: {formatMoney(metrics.feeTotal, metrics.displayCurr)}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Net Studio Earnings</span>
              <Wallet className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-2xl font-bold text-emerald-700 tabular-nums">
              {formatMoney(metrics.netTotal, metrics.displayCurr)}
            </p>
            <p className="text-xs text-slate-500">
              After {previewFee.feePercent}% OutGo platform fee
            </p>
          </div>
        </section>

        {/* Functional Tabs */}
        <Tabs defaultValue="interactions" className="space-y-5">
          <TabsList className="bg-white border border-slate-200 p-1 rounded-xl flex flex-wrap h-auto gap-1 w-fit max-w-full">
            <TabsTrigger value="interactions" className="rounded-lg text-xs sm:text-sm">
              Interactions & Memberships ({vendorInteractions.length})
            </TabsTrigger>
            <TabsTrigger value="pricing" className="rounded-lg text-xs sm:text-sm">
              Membership Pricing & Fees
            </TabsTrigger>
            <TabsTrigger value="profile" className="rounded-lg text-xs sm:text-sm">
              Studio Details
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Live Interactions */}
          <TabsContent value="interactions" className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-950">Member Inquiries & Membership Receipts</h2>
                  <p className="text-xs text-slate-500">
                    Every member who joins a plan or sends a service inquiry appears below.
                  </p>
                </div>
              </div>

              {vendorInteractions.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-medium text-slate-800">No interactions recorded yet</p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Once members purchase a monthly gym pass or send an inquiry from your public studio page, full contact and payout details appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {vendorInteractions.map((item) => (
                    <div
                      key={item.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant="outline"
                            className={
                              item.interactionType === "membership_purchase"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 text-xs"
                                : "bg-blue-50 text-blue-700 border-blue-200 text-xs"
                            }
                          >
                            {item.interactionType === "membership_purchase"
                              ? "Paid Membership"
                              : "Service Inquiry"}
                          </Badge>
                          <span className="font-semibold text-sm text-slate-950">
                            {item.actorName}
                          </span>
                          {item.actorEmail && (
                            <span className="text-xs text-slate-500 truncate">{item.actorEmail}</span>
                          )}
                        </div>

                        <p className="text-sm text-slate-700 break-words">{item.details}</p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                          <span>{new Date(item.createdAt).toLocaleString()}</span>
                          {item.payment && (
                            <span className="font-mono text-slate-500">
                              Ref: {item.payment.reference}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-end justify-between gap-2 shrink-0">
                        {item.payment && (
                          <div className="text-right">
                            <p className="text-sm font-bold text-emerald-700 tabular-nums">
                              +{formatMoney(item.payment.netPayout, item.payment.currency)} net
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              Gross {formatMoney(item.payment.grossAmount, item.payment.currency)} · {item.payment.feePercent}% fee
                            </p>
                          </div>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setReportTarget({
                              id: item.actorUserId || item.id,
                              name: item.actorName || "Member",
                              userId: item.actorUserId,
                              context: `Vendor interaction (${currentVendor.business_name}): ${item.details}`,
                            })
                          }
                          className="h-7 px-2 text-xs text-slate-500 hover:text-red-600"
                        >
                          <Flag className="w-3 h-3 mr-1" />
                          Report
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* Tab 2: Pricing & Fees */}
          <TabsContent value="pricing">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form
                onSubmit={handleSavePricing}
                className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
              >
                <div>
                  <h2 className="text-lg font-semibold text-slate-950">Monthly Gym Membership Rate</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Set the price shown on your studio detail page for instant member signups.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="plan-name">Membership Plan Name</Label>
                  <Input
                    id="plan-name"
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value)}
                    placeholder="Monthly All-Access"
                    className="rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="membership-price">Monthly Rate</Label>
                    <Input
                      id="membership-price"
                      type="number"
                      min="1"
                      step="any"
                      value={membershipPrice}
                      onChange={(e) => setMembershipPrice(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="membership-currency">Currency</Label>
                    <Select value={currency} onValueChange={(v) => setCurrency(v as "NGN" | "USD")}>
                      <SelectTrigger id="membership-currency" className="rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NGN">NGN (₦)</SelectItem>
                        <SelectItem value="USD">USD ($)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={savingPricing}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Save Pricing
                </Button>
              </form>

              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <div className="flex items-center gap-2 text-blue-600 text-xs font-semibold uppercase tracking-wider">
                  <TrendingUp className="w-4 h-4" />
                  Live Payout Simulation
                </div>
                <h3 className="text-lg font-semibold text-slate-950">Per-Membership Settlement</h3>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Member Pays</span>
                    <span className="font-semibold text-slate-950 tabular-nums">
                      {formatMoney(previewFee.grossAmount, currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">OutGo Platform Deduction ({previewFee.feePercent}%)</span>
                    <span className="text-red-600 font-medium tabular-nums">
                      -{formatMoney(previewFee.platformFeeAmount, currency)}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                    <span className="font-semibold text-slate-950">Your Net Payout</span>
                    <span className="text-lg font-bold text-emerald-700 tabular-nums">
                      {formatMoney(previewFee.netPayout, currency)}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Platform percentage rates are managed centrally by OutGo Administrators to keep studio payouts predictable while supporting payment processing and booking protection.
                </p>
              </div>
            </div>
          </TabsContent>

          {/* Tab 3: Edit Studio Details */}
          <TabsContent value="profile">
            <form
              onSubmit={handleSaveProfile}
              className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-slate-950">Edit Public Studio Listing</h2>
                  <p className="text-xs text-slate-500">
                    Keep hours, contact channels, and services accurate for members discovering your venue.
                  </p>
                </div>
                <CheckCircle2 className="w-5 h-5 text-slate-300" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-bname">Business Name *</Label>
                  <Input
                    id="edit-bname"
                    value={editBusinessName}
                    onChange={(e) => setEditBusinessName(e.target.value)}
                    className="rounded-xl"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-city">City *</Label>
                  <Input
                    id="edit-city"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    className="rounded-xl"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-address">Street Address</Label>
                  <Input
                    id="edit-address"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-hours">Operating Hours</Label>
                  <Input
                    id="edit-hours"
                    value={editHours}
                    onChange={(e) => setEditHours(e.target.value)}
                    placeholder="Mon–Sat 6:00 AM – 9:00 PM"
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-phone">Phone Number</Label>
                  <Input
                    id="edit-phone"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-website">Website</Label>
                  <Input
                    id="edit-website"
                    value={editWebsite}
                    onChange={(e) => setEditWebsite(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-services">Services (comma-separated)</Label>
                <Input
                  id="edit-services"
                  value={editServicesText}
                  onChange={(e) => setEditServicesText(e.target.value)}
                  placeholder="Strength Training, Reformer Pilates, Cold Plunge, Personal Coaching"
                  className="rounded-xl"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-desc">Description</Label>
                <Textarea
                  id="edit-desc"
                  rows={4}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="rounded-xl"
                />
              </div>

              <Button
                type="submit"
                disabled={savingProfile}
                className="bg-slate-900 hover:bg-slate-800 text-white rounded-xl"
              >
                {savingProfile ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-2" />
                )}
                Update Studio Profile
              </Button>
            </form>
          </TabsContent>
        </Tabs>
        </div>
      </div>

      {reportTarget && (
        <ReportModal
          open={Boolean(reportTarget)}
          onOpenChange={(open) => {
            if (!open) setReportTarget(null);
          }}
          targetType="user"
          targetId={reportTarget.id}
          targetName={reportTarget.name}
          targetUserId={reportTarget.userId}
          context={reportTarget.context}
        />
      )}
    </Layout>
  );
}
