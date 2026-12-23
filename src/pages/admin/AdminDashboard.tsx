import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchAllAdminTransactions,
  formatMoney,
  getPlatformFeeConfig,
  type PaymentTransactionRecord,
} from "@/lib/payments";
import { fetchAdminModerationQueue, type SafetyQueueItem } from "@/utils/moderation";
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Users,
} from "lucide-react";
import { toast } from "sonner";

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalVendors: 0,
    pendingVendors: 0,
    activeVendors: 0,
    totalEvents: 0,
    suspendedUsers: 0,
  });
  const [pendingVendorRows, setPendingVendorRows] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransactionRecord[]>([]);
  const [safetyQueue, setSafetyQueue] = useState<SafetyQueueItem[]>([]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [profilesRes, vendorsRes, eventsRes, txList, safetyList] = await Promise.all([
        supabase.rpc("admin_get_all_profiles"),
        supabase.rpc("admin_get_all_vendors"),
        supabase.rpc("admin_get_all_events"),
        fetchAllAdminTransactions(),
        fetchAdminModerationQueue(),
      ]);

      const profiles = Array.isArray(profilesRes.data)
        ? profilesRes.data
        : (await supabase.from("profiles").select("*")).data || [];
      const vendors = Array.isArray(vendorsRes.data)
        ? vendorsRes.data
        : (await supabase.from("vendors").select("*")).data || [];
      const events = Array.isArray(eventsRes.data)
        ? eventsRes.data
        : (await supabase.from("events").select("*")).data || [];

      const pendingList = vendors.filter((v: any) => !v.status || v.status === "pending");

      setStats({
        totalUsers: profiles.length,
        suspendedUsers: profiles.filter((p: any) => p.role === "suspended").length,
        totalVendors: vendors.length,
        pendingVendors: pendingList.length,
        activeVendors: vendors.filter((v: any) => v.status === "active" || v.status === "approved").length,
        totalEvents: events.length,
      });
      setPendingVendorRows(pendingList.slice(0, 5));
      setTransactions(txList);
      setSafetyQueue(safetyList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleQuickApproveVendor = async (vendor: any) => {
    const { error } = await supabase
      .from("vendors")
      .update({ status: "active" })
      .eq("id", vendor.id);
    if (error) {
      toast.error("Failed to approve vendor: " + error.message);
      return;
    }
    if (vendor.owner_id) {
      await supabase.from("notifications").insert({
        user_id: vendor.owner_id,
        title: "Partner Studio Approved",
        message: `${vendor.business_name} is now live on the OutGo Partner Directory.`,
        type: "system",
        read: false,
      });
    }
    toast.success(`${vendor.business_name} approved and published!`);
    loadAll();
  };

  const feeConfig = getPlatformFeeConfig();
  const grossVolume = transactions.reduce((sum, tx) => sum + (tx.grossAmount || 0), 0);
  const feeRevenue = transactions.reduce((sum, tx) => sum + (tx.platformFeeAmount || 0), 0);
  const openSafetyCount = safetyQueue.filter((item) => item.status === "pending").length;

  return (
    <AdminLayout
      title="Platform Overview"
      subtitle="Live oversight across members, partner studios, activities, payments, and trust & safety."
      actions={
        <Button type="button" variant="outline" size="sm" onClick={loadAll} className="rounded-xl">
          <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      }
    >
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          <p className="text-sm font-medium">Loading platform telemetry...</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top Metrics */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link
              to="/admin/users"
              className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-slate-300 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Registered Users</span>
                <Users className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-2xl font-bold text-slate-950 tabular-nums">{stats.totalUsers}</p>
              <p className="text-xs text-slate-500">
                {stats.suspendedUsers} suspended · Manage roles →
              </p>
            </Link>

            <Link
              to="/admin/vendors"
              className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-slate-300 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Partner Studios</span>
                <Building2 className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-bold text-slate-950 tabular-nums">{stats.totalVendors}</p>
              <p className="text-xs text-slate-500">
                {stats.activeVendors} active · {stats.pendingVendors} pending review →
              </p>
            </Link>

            <Link
              to="/admin/events"
              className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-slate-300 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Live Activities</span>
                <Activity className="w-4 h-4 text-slate-700" />
              </div>
              <p className="text-2xl font-bold text-slate-950 tabular-nums">{stats.totalEvents}</p>
              <p className="text-xs text-slate-500">Hosted experiences & passes →</p>
            </Link>

            <Link
              to="/admin/revenue"
              className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-slate-300 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Platform Fees Earned</span>
                <CreditCard className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-2xl font-bold text-emerald-700 tabular-nums">
                {formatMoney(feeRevenue, feeConfig.currency)}
              </p>
              <p className="text-xs text-slate-500">
                From {formatMoney(grossVolume, feeConfig.currency)} gross volume →
              </p>
            </Link>
          </section>

          {/* Action Alert Banners */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Safety & Moderation Card */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className={`w-5 h-5 ${openSafetyCount > 0 ? "text-red-600" : "text-emerald-600"}`} />
                  <h2 className="text-base font-semibold text-slate-950">Trust & Safety Queue</h2>
                </div>
                <Badge
                  className={
                    openSafetyCount > 0
                      ? "bg-red-50 text-red-700 border-red-200"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200"
                  }
                >
                  {openSafetyCount} Pending
                </Badge>
              </div>

              {safetyQueue.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No user reports or automated content safety flags recorded yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {safetyQueue.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-3 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {item.targetName || item.offendingUserEmail || "Flagged Content"}
                        </p>
                        <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">
                          {item.category}: {item.reason}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-[11px] shrink-0">
                        {item.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}

              <Button asChild variant="outline" size="sm" className="w-full rounded-xl">
                <Link to="/admin/moderation">
                  Open Safety Review Center
                  <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </Link>
              </Button>
            </section>

            {/* Pending Vendor Approvals */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-blue-600" />
                  <h2 className="text-base font-semibold text-slate-950">Pending Studio Applications</h2>
                </div>
                <Badge variant="outline">{stats.pendingVendors} Waiting</Badge>
              </div>

              {pendingVendorRows.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 rounded-xl p-3">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  All submitted vendor applications have been reviewed.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {pendingVendorRows.map((vendor) => (
                    <div
                      key={vendor.id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-950 truncate">
                          {vendor.business_name}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {vendor.business_type || "Studio"} · {vendor.city || "Unknown city"}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleQuickApproveVendor(vendor)}
                        className="h-8 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs"
                      >
                        Approve Now
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <Button asChild variant="outline" size="sm" className="w-full rounded-xl">
                <Link to="/admin/vendors">
                  Manage All Partner Studios
                  <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </Link>
              </Button>
            </section>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
