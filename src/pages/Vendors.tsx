import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import VendorCard from "@/components/cards/VendorCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAdminStatus } from "@/hooks/useAdminStatus";
import { readVendorPricingMeta } from "@/pages/VendorDetail";
import { Building2, Loader2, MapPin, Plus, Search, Sparkles } from "lucide-react";

interface DbVendor {
  id: string;
  owner_id?: string | null;
  business_name: string;
  business_type?: string | null;
  address?: string | null;
  city?: string | null;
  operating_hours?: string | null;
  services?: string[] | null;
  description?: string | null;
  status?: string | null;
  created_at?: string | null;
}

const CATEGORY_OPTIONS = [
  { value: "all", label: "All Categories" },
  { value: "Gym", label: "Gyms & Training" },
  { value: "Studio", label: "Yoga & Pilates Studios" },
  { value: "Wellness", label: "Wellness & Recovery" },
  { value: "Sports", label: "Sports & Courts" },
  { value: "Club", label: "Running & Outdoor Clubs" },
];

export default function Vendors() {
  const { user } = useAdminStatus();
  const [vendors, setVendors] = useState<DbVendor[]>([]);
  const [pendingOwnCount, setPendingOwnCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [cityFilter, setCityFilter] = useState("all");

  useEffect(() => {
    let mounted = true;
    const loadVendors = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("vendors")
        .select("*")
        .in("status", ["active", "approved"])
        .order("created_at", { ascending: false });

      if (!mounted) return;
      if (!error && Array.isArray(data)) {
        setVendors(data as DbVendor[]);
      }

      if (user?.id) {
        const { count } = await supabase
          .from("vendors")
          .select("id", { count: "exact", head: true })
          .eq("owner_id", user.id)
          .eq("status", "pending");
        if (mounted) setPendingOwnCount(count || 0);
      }

      if (mounted) setLoading(false);
    };
    loadVendors();
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  const availableCities = useMemo(() => {
    const set = new Set<string>();
    vendors.forEach((v) => {
      if (v.city && v.city.trim()) set.add(v.city.trim());
    });
    return Array.from(set).sort();
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vendors.filter((v) => {
      const matchesCity = cityFilter === "all" || (v.city || "").toLowerCase() === cityFilter.toLowerCase();
      const typeStr = (v.business_type || "").toLowerCase();
      const matchesCategory = categoryFilter === "all" || typeStr.includes(categoryFilter.toLowerCase());
      const serviceText = Array.isArray(v.services) ? v.services.join(" ").toLowerCase() : "";
      const matchesQuery =
        !q ||
        v.business_name.toLowerCase().includes(q) ||
        (v.description || "").toLowerCase().includes(q) ||
        (v.city || "").toLowerCase().includes(q) ||
        typeStr.includes(q) ||
        serviceText.includes(q);
      return matchesCity && matchesCategory && matchesQuery;
    });
  }, [vendors, searchQuery, categoryFilter, cityFilter]);

  return (
    <Layout>
      <div className="bg-slate-50/70 min-h-screen py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto w-full space-y-8">
        {/* Header */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-600">
              <Building2 className="w-4 h-4" />
              Partner Gyms & Studios
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
              Trusted spaces to train, recover, and connect
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Explore verified gyms, studios, and athletic clubs. Purchase monthly memberships directly or inquire about coaching and drop-in sessions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {user && (
              <Button asChild variant="outline" className="rounded-xl border-slate-200">
                <Link to="/vendor-dashboard">Vendor Portal</Link>
              </Button>
            )}
            <Button asChild className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl">
              <Link to="/vendor-signup">
                <Plus className="w-4 h-4 mr-1.5" />
                Partner With OutGo
              </Link>
            </Button>
          </div>
        </section>

        {pendingOwnCount > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-950">
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                You have {pendingOwnCount} partner studio application awaiting admin verification. Once approved, it appears publicly here.
              </span>
            </div>
            <Button asChild size="sm" variant="outline" className="bg-white border-amber-300 shrink-0">
              <Link to="/vendor-dashboard">View Studio Status</Link>
            </Button>
          </div>
        )}

        {/* Filter Bar */}
        <section className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search gyms, pilates, recovery, or city..."
              className="pl-10 bg-white border-slate-200 rounded-xl h-11"
            />
          </div>

          <div className="sm:col-span-3">
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="bg-white border-slate-200 rounded-xl h-11">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORY_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="sm:col-span-3">
            <Select value={cityFilter} onValueChange={setCityFilter}>
              <SelectTrigger className="bg-white border-slate-200 rounded-xl h-11">
                <div className="flex items-center gap-2 truncate">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <SelectValue placeholder="All Cities" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Cities</SelectItem>
                {availableCities.map((city) => (
                  <SelectItem key={city} value={city}>
                    {city}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </section>

        {/* Results */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            <p className="text-sm font-medium">Loading verified partner venues...</p>
          </div>
        ) : filteredVendors.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center mx-auto">
              <Building2 className="w-6 h-6 text-slate-500" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="text-lg font-semibold text-slate-950">No matching partner studios yet</h2>
              <p className="text-sm text-slate-600">
                {vendors.length === 0
                  ? "Be the first gym, fitness studio, or wellness space in your area to register on OutGo."
                  : "Try clearing one of your search filters or exploring all cities."}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              {vendors.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSearchQuery("");
                    setCategoryFilter("all");
                    setCityFilter("all");
                  }}
                  className="rounded-xl"
                >
                  Clear Filters
                </Button>
              )}
              <Button asChild className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl">
                <Link to="/vendor-signup">List Your Studio</Link>
              </Button>
            </div>
          </div>
        ) : (
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVendors.map((vendor) => {
              const pricing = readVendorPricingMeta(vendor.id);
              return (
                <VendorCard
                  key={vendor.id}
                  id={vendor.id}
                  businessName={vendor.business_name}
                  businessType={vendor.business_type || "Partner Studio"}
                  description={vendor.description || ""}
                  city={vendor.city || ""}
                  address={vendor.address || ""}
                  operatingHours={vendor.operating_hours || ""}
                  services={Array.isArray(vendor.services) ? vendor.services : []}
                  membershipPrice={pricing.membershipPrice}
                  currency={pricing.currency}
                  verified={vendor.status === "active" || vendor.status === "approved"}
                />
              );
            })}
          </section>
        )}
        </div>
      </div>
    </Layout>
  );
}
