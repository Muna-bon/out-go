import { useState, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, Users, Clock, Footprints, Search, Zap, RefreshCw } from "lucide-react";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import PartnerCard from "@/components/cards/PartnerCard";
import { useUserLocation } from "@/context/LocationContext";
import { supabase } from "@/integrations/supabase/client";

export interface PartnerItem {
  id: string;
  name: string;
  email?: string | null;
  avatar: string | null;
  age: number | null;
  distance: string;
  location?: string | null;
  activityType: string;
  preferredTime: string;
  pace: string;
  bio: string;
  interests: string[];
  rating: number;
  completedPairings: number;
  isOnline: boolean;
}

const capitalizeWord = (val?: string | null, fallback = "Moderate"): string => {
  if (!val || !val.trim()) return fallback;
  const cleaned = val.trim().toLowerCase();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0 },
};

const FindPartner = () => {
  const { location: userCity, isLocating, detectLocation } = useUserLocation();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [realPartners, setRealPartners] = useState<PartnerItem[]>([]);
  const [relationshipMap, setRelationshipMap] = useState<
    Record<string, { status: "sent" | "incoming" | "accepted"; requestId: string }>
  >({});
  const [isLoadingPartners, setIsLoadingPartners] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [activityFilter, setActivityFilter] = useState("all");
  const [paceFilter, setPaceFilter] = useState("all");
  const [timeFilter, setTimeFilter] = useState("all");

  const loadData = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      setCurrentUser(user || null);

      // Fetch ONLY real user profiles from Supabase public.profiles
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("*")
        .order("updated_at", { ascending: false });

      if (!profilesError && Array.isArray(profilesData)) {
        const mappedReal: PartnerItem[] = profilesData
          .filter((row: any) => row.name && row.name.trim().length > 0)
          .map((row: any) => {
            const rowLoc = (row.location || "").trim();
            const isSameCity =
              rowLoc &&
              userCity &&
              userCity !== "Detecting location..." &&
              rowLoc.toLowerCase() === userCity.toLowerCase();

            return {
              id: row.id,
              name: row.name.trim(),
              email: row.email || null,
              avatar: row.avatar_url || null,
              age: row.age || null,
              distance: isSameCity ? `Same City (${rowLoc})` : rowLoc || "Location not set",
              location: rowLoc,
              activityType: row.activity_type
                ? capitalizeWord(row.activity_type, "Walking & Jogging")
                : "Walking & Jogging",
              preferredTime: row.preferred_time || "Flexible",
              pace: capitalizeWord(row.pace, "Moderate"),
              bio:
                row.bio && row.bio.trim().length > 0
                  ? row.bio.trim()
                  : "Active OutGo member ready to connect for workouts and outdoor activities.",
              interests:
                Array.isArray(row.interests) && row.interests.length > 0
                  ? row.interests
                  : ["Active Lifestyle"],
              rating: Number(row.rating) || 5.0,
              completedPairings: Number(row.completed_pairings) || 0,
              isOnline: Boolean(row.is_online),
            };
          });

        setRealPartners(mappedReal);
      }

      // Load real relationship status in BOTH directions from pairing_requests
      if (user) {
        const { data: reqRows } = await supabase
          .from("pairing_requests")
          .select("id, sender_id, receiver_id, status")
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
          .in("status", ["pending", "accepted"]);

        if (Array.isArray(reqRows)) {
          const map: Record<string, { status: "sent" | "incoming" | "accepted"; requestId: string }> = {};
          reqRows.forEach((r: any) => {
            const otherId = r.sender_id === user.id ? r.receiver_id : r.sender_id;
            if (!otherId) return;
            if (r.status === "accepted") {
              map[otherId] = { status: "accepted", requestId: r.id };
            } else if (r.status === "pending" && !map[otherId]) {
              map[otherId] = {
                status: r.sender_id === user.id ? "sent" : "incoming",
                requestId: r.id,
              };
            }
          });
          setRelationshipMap(map);
        }
      } else {
        setRelationshipMap({});
      }
    } catch (err) {
      console.warn("Error loading real partners:", err);
    } finally {
      setIsLoadingPartners(false);
    }
  }, [userCity]);

  useEffect(() => {
    loadData();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadData();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadData]);

  // Exclude ONLY the currently authenticated user by exact UUID
  const visiblePartners = useMemo(() => {
    return realPartners.filter((partner) => {
      if (currentUser?.id && partner.id === currentUser.id) {
        return false;
      }
      return true;
    });
  }, [realPartners, currentUser]);

  const filteredPartners = visiblePartners.filter((partner) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      partner.name.toLowerCase().includes(q) ||
      partner.bio.toLowerCase().includes(q) ||
      (partner.location || "").toLowerCase().includes(q) ||
      partner.interests.some((i) => i.toLowerCase().includes(q));

    const matchesActivity =
      activityFilter === "all" ||
      partner.activityType.toLowerCase().includes(activityFilter) ||
      partner.interests.some((i) => i.toLowerCase().includes(activityFilter));

    const matchesPace =
      paceFilter === "all" || partner.pace.toLowerCase() === paceFilter;

    const matchesTime =
      timeFilter === "all" ||
      partner.preferredTime.toLowerCase().includes(timeFilter) ||
      partner.preferredTime.toLowerCase() === "flexible";

    return matchesSearch && matchesActivity && matchesPace && matchesTime;
  });

  return (
    <Layout>
      {/* Hero Section */}
      <section className="pt-28 pb-12 gradient-bg-hero">
        <div className="container-app">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center max-w-3xl mx-auto"
          >
            <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-sm px-4 py-2 rounded-full text-sm font-medium text-primary-foreground mb-6">
              <Users className="h-4 w-4" />
              Find Your Activity Partner
            </div>
            <h1 className="text-4xl md:text-5xl font-bold text-primary-foreground mb-4">
              Never Walk Alone
            </h1>
            <p className="text-lg text-primary-foreground/85 mb-8">
              Connect with real OutGo members nearby who share your pace, schedule, and fitness goals.
            </p>

            {/* Real Live Summary */}
            <div className="flex flex-wrap justify-center gap-4 mt-6">
              <div className="bg-white/10 backdrop-blur-sm px-6 py-3 rounded-2xl border border-white/15">
                <div className="text-2xl font-bold text-primary-foreground">
                  {visiblePartners.length}
                </div>
                <div className="text-xs text-primary-foreground/75 uppercase tracking-wider">
                  Available Partners
                </div>
              </div>
              <div className="bg-white/10 backdrop-blur-sm px-6 py-3 rounded-2xl border border-white/15">
                <div className="text-2xl font-bold text-primary-foreground">Real-Time</div>
                <div className="text-xs text-primary-foreground/75 uppercase tracking-wider">
                  Direct Messaging &amp; Scheduling
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Filters Section */}
      <section className="py-6 border-b border-border bg-background sticky top-16 lg:top-20 z-30">
        <div className="container-app">
          {/* Active Location Indicator & Auto-Detect Trigger */}
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2 pb-3 border-b border-border/50">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs text-muted-foreground">Showing partners near:</span>
              <span className="text-xs font-semibold text-foreground bg-muted/60 px-2.5 py-1 rounded-full border border-border">
                📍 {userCity}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await detectLocation(false);
                  await loadData();
                }}
                disabled={isLocating}
                className="text-xs text-primary hover:underline flex items-center gap-1 font-medium bg-primary/5 hover:bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20 transition-colors"
              >
                <RefreshCw className={`h-3 w-3 ${isLocating ? "animate-spin" : ""}`} />
                {isLocating ? "Detecting GPS..." : "Refresh location"}
              </button>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row gap-4 items-center">
            {/* Search */}
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                placeholder="Search members by name, city, bio, or interests..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 h-12"
              />
            </div>

            {/* Filters */}
            <div className="flex flex-wrap gap-3 w-full lg:w-auto">
              <Select value={activityFilter} onValueChange={setActivityFilter}>
                <SelectTrigger className="w-[140px] h-12">
                  <Footprints className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Activity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Activities</SelectItem>
                  <SelectItem value="walking">Walking</SelectItem>
                  <SelectItem value="jogging">Jogging</SelectItem>
                  <SelectItem value="fitness">Fitness</SelectItem>
                  <SelectItem value="cycling">Cycling</SelectItem>
                </SelectContent>
              </Select>

              <Select value={paceFilter} onValueChange={setPaceFilter}>
                <SelectTrigger className="w-[130px] h-12">
                  <Zap className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Pace" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any Pace</SelectItem>
                  <SelectItem value="leisurely">Leisurely</SelectItem>
                  <SelectItem value="moderate">Moderate</SelectItem>
                  <SelectItem value="fast">Fast</SelectItem>
                </SelectContent>
              </Select>

              <Select value={timeFilter} onValueChange={setTimeFilter}>
                <SelectTrigger className="w-[130px] h-12">
                  <Clock className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Time" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any Time</SelectItem>
                  <SelectItem value="morning">Morning</SelectItem>
                  <SelectItem value="afternoon">Afternoon</SelectItem>
                  <SelectItem value="evening">Evening</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Active Filters */}
          {(activityFilter !== "all" || paceFilter !== "all" || timeFilter !== "all") && (
            <div className="flex flex-wrap gap-2 mt-4">
              {activityFilter !== "all" && (
                <Badge variant="secondary" className="capitalize">
                  {activityFilter}
                </Badge>
              )}
              {paceFilter !== "all" && (
                <Badge variant="secondary" className="capitalize">
                  {paceFilter} pace
                </Badge>
              )}
              {timeFilter !== "all" && (
                <Badge variant="secondary" className="capitalize">
                  {timeFilter}
                </Badge>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setActivityFilter("all");
                  setPaceFilter("all");
                  setTimeFilter("all");
                }}
              >
                Clear all
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Results Section */}
      <section className="py-12">
        <div className="container-app">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-xl font-semibold">
              {isLoadingPartners
                ? "Loading active members..."
                : `${filteredPartners.length} member${filteredPartners.length === 1 ? "" : "s"} available`}
            </h2>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 text-primary" />
              <span>{userCity}</span>
            </div>
          </div>

          {isLoadingPartners ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="card-elevated p-6 h-72 animate-pulse bg-muted/40" />
              ))}
            </div>
          ) : (
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="grid md:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              <AnimatePresence>
                {filteredPartners.map((partner) => {
                  const rel = relationshipMap[partner.id];
                  return (
                    <motion.div key={partner.id} variants={itemVariants} layout>
                      <PartnerCard
                        {...partner}
                        relationshipStatus={rel?.status || null}
                        relationshipRequestId={rel?.requestId}
                        onRelationshipChanged={loadData}
                      />
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          )}

          {!isLoadingPartners && filteredPartners.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-16 bg-muted/20 rounded-2xl border border-dashed border-border"
            >
              <Users className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">No matching members found</h3>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                {visiblePartners.length === 0
                  ? "Other registered members who complete their profile will appear here automatically."
                  : "Try adjusting your search or filter selections to discover more activity partners."}
              </p>
              {(searchQuery || activityFilter !== "all" || paceFilter !== "all" || timeFilter !== "all") && (
                <Button
                  onClick={() => {
                    setSearchQuery("");
                    setActivityFilter("all");
                    setPaceFilter("all");
                    setTimeFilter("all");
                  }}
                >
                  Reset Filters
                </Button>
              )}
            </motion.div>
          )}
        </div>
      </section>
    </Layout>
  );
};

export default FindPartner;
