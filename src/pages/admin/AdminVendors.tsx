import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { readVendorPricingMeta } from "@/pages/VendorDetail";
import { formatMoney } from "@/lib/payments";
import { Ban, Building2, CheckCircle2, ExternalLink, Loader2, RefreshCw, Search, XCircle } from "lucide-react";
import { toast } from "sonner";

export default function AdminVendors() {
  const [vendors, setVendors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadVendors = async () => {
    setLoading(true);
    try {
      const rpc = await supabase.rpc("admin_get_all_vendors");
      if (!rpc.error && Array.isArray(rpc.data)) {
        setVendors(rpc.data);
      } else {
        const direct = await supabase
          .from("vendors")
          .select("*")
          .order("created_at", { ascending: false });
        setVendors(direct.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVendors();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      const st = (v.status || "pending").toLowerCase();
      const matchesStatus = statusFilter === "all" || st === statusFilter;
      const matchesQuery =
        !q ||
        (v.business_name || "").toLowerCase().includes(q) ||
        (v.city || "").toLowerCase().includes(q) ||
        (v.email || "").toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [vendors, search, statusFilter]);

  const setVendorStatus = async (vendor: any, newStatus: "active" | "suspended" | "rejected") => {
    setBusyId(vendor.id);
    const { error } = await supabase
      .from("vendors")
      .update({ status: newStatus })
      .eq("id", vendor.id);

    if (error) {
      toast.error("Failed to update vendor: " + error.message);
    } else {
      if (vendor.owner_id) {
        const titleMap = {
          active: "Partner Studio Approved",
          suspended: "Partner Studio Suspended",
          rejected: "Partner Application Not Approved",
        };
        const msgMap = {
          active: `${vendor.business_name} is now live on OutGo.`,
          suspended: `${vendor.business_name} has been paused following an administrator review.`,
          rejected: `${vendor.business_name} was not approved. Please review requirements and contact support.`,
        };
        await supabase.from("notifications").insert({
          user_id: vendor.owner_id,
          title: titleMap[newStatus],
          message: msgMap[newStatus],
          type: "system",
          read: false,
        });
      }
      toast.success(`${vendor.business_name} marked as ${newStatus}.`);
      await loadVendors();
    }
    setBusyId(null);
  };

  return (
    <AdminLayout
      title="Vendor & Gym Approvals"
      subtitle="Verify, monitor, and manage gyms, fitness studios, and local venues on OutGo."
      actions={
        <Button type="button" variant="outline" size="sm" onClick={loadVendors} className="rounded-xl">
          <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vendor studios by name, city, or email..."
            className="pl-10 bg-white rounded-xl"
          />
        </div>
        <div className="sm:col-span-4">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="bg-white rounded-xl">
              <SelectValue placeholder="Filter status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Studios ({vendors.length})</SelectItem>
              <SelectItem value="pending">Pending Review</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          <Building2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          No studios matched your filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((vendor) => {
            const st = (vendor.status || "pending").toLowerCase();
            const pricing = readVendorPricingMeta(vendor.id);
            return (
              <div
                key={vendor.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base text-slate-950 truncate">
                        {vendor.business_name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {vendor.business_type || "Fitness Venue"} · {vendor.city || "City unset"}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        st === "active" || st === "approved"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : st === "suspended" || st === "rejected"
                          ? "bg-red-50 text-red-700 border-red-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }
                    >
                      {st}
                    </Badge>
                  </div>

                  {vendor.description && (
                    <p className="text-xs text-slate-600 line-clamp-2">{vendor.description}</p>
                  )}

                  <div className="text-xs text-slate-500 space-y-1 pt-1">
                    {vendor.email && <div>Email: {vendor.email}</div>}
                    {vendor.phone && <div>Phone: {vendor.phone}</div>}
                    <div>
                      Membership Rate:{" "}
                      <span className="font-semibold text-slate-900">
                        {formatMoney(pricing.membershipPrice, pricing.currency)}/mo
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <Button asChild variant="ghost" size="sm" className="h-8 text-xs">
                    <Link to={`/vendors/${vendor.id}`}>
                      Public View
                      <ExternalLink className="w-3 h-3 ml-1" />
                    </Link>
                  </Button>

                  <div className="flex flex-wrap items-center gap-2">
                    {st !== "active" && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={busyId === vendor.id}
                        onClick={() => setVendorStatus(vendor, "active")}
                        className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                        Approve
                      </Button>
                    )}
                    {st !== "suspended" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyId === vendor.id}
                        onClick={() => setVendorStatus(vendor, "suspended")}
                        className="h-8 rounded-lg text-xs text-amber-700 border-amber-200 hover:bg-amber-50"
                      >
                        <Ban className="w-3.5 h-3.5 mr-1" />
                        Suspend
                      </Button>
                    )}
                    {st === "pending" && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={busyId === vendor.id}
                        onClick={() => setVendorStatus(vendor, "rejected")}
                        className="h-8 rounded-lg text-xs"
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1" />
                        Reject
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AdminLayout>
  );
}
