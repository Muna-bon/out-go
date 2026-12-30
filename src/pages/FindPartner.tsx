import { useState, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { MapPin, Users, Clock, Footprints, Search, Zap, RefreshCw, Lock, ArrowRight } from "lucide-react";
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
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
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
  const { unreadBySender } = useUnreadMessages();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [authChecked, setAuthChecked] = useState(false);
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
      setAuthChecked(true);

      // Protect member privacy: never load/expose member profiles for logged-out visitors
      if (!user) {
        setRealPartners([]);
        setRelationshipMap({});
        setIsLoadingPartners(false);
        return;
      }

      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("*")
        .order("updated_at", { ascending: false });

      if (!profilesError && Array.isArray(profilesData)) {
        const mappedReal: PartnerItem[] = profilesData
          .filter((row: any) => row.name && row.name.trim().length > 0 && row.role !== "suspended")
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

  // Exclude ONLY the currently authenticated user's exact UUID
  const visiblePartners = useMemo(() => {
    return realPartners.filter((partner) => partner.id !== currentUser?.id);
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

  // Logged-out visitor gate — never expose available partners publicly
  if (authChecked && !currentUser) {
    return (
      <Layout>
        <section className="py-24 sm:py-32 bg-muted/20 min-h-[75vh] flex items-center">
          <div className="container-app max-w-lg text-center">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-6">
              <Lock className="h-7 w-7" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight mb-3">
              Members-Only Partner Directory
            </h1>
            <p className="text-muted-foreground text-base leading-relaxed mb-8">
              OutGo protects member privacy. Sign in or create a verified profile to discover compatible activity partners, send pairing requests, and chat safely.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link to="/signup">
                <Button size="lg" className="w-full sm:w-auto gap-2 px-7">
                  Create Free Account
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/login">
                <Button size="lg" variant="outline" className="w-full sm:w-auto px-7">
                  Log In
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </Layout>
    );
  }

  return (
    <Layout>
      {/* Clean Header */}
      <section className="pt-12 pb-10 border-b border-border bg-card">
        <div className="container-app">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary bg-primary/10 px-3 py-1 rounded-full mb-3">
                <Users className="h-3.5 w-3.5" />
                Partner Network
              </div>
              <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">
                Find Your Activity Partner
              </h1>
              <p className="text-muted-foreground text-base">
                Connect with verified OutGo members nearby who share your pace, workout schedule, and fitness goals.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="px-4 py-2.5 rounded-xl bg-muted/60 border border-border text-sm">
                <span className="font-bold text-foreground">{visiblePartners.length}</span>{" "}
                <span className="text-muted-foreground">verified member{visiblePartners.length === 1 ? "" : "s"}</span>
              </div>
              <Link to="/my-pairings">
                <Button variant="outline" className="rounded-xl">
                  My Pairings
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Filters Section */}
      <section className="py-5 border-b border-border bg-background/95 backdrop-blur-sm sticky top-16 lg:top-20 z-30">
        <div className="container-app">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2 pb-3 border-b border-border/50">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="text-xs text-muted-foreground shrink-0">Near:</span>
              <span className="text-xs font-semibold text-foreground bg-muted/60 px-2.5 py-1 rounded-full border border-border truncate max-w-[200px] sm:max-w-none">
                {userCity}
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                await detectLocation(false);
                await loadData();
              }}
              disabled={isLocating}
              className="text-xs text-primary hover:underline flex items-center gap-1 font-medium bg-primary/5 hover:bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20 transition-colors shrink-0"
            >
              <RefreshCw className={`h-3 w-3 ${isLocating ? "animate-spin" : ""}`} />
              {isLocating ? "Detecting..." : "Refresh location"}
            </button>
          </div>

          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search members by name, city, bio, or interests..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-11"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:flex-wrap gap-2.5 w-full lg:w-auto">
              <Select value={activityFilter} onValueChange={setActivityFilter}>
                <SelectTrigger className="w-full sm:w-[140px] h-11 text-xs sm:text-sm">
                  <Footprints className="h-4 w-4 mr-1.5 shrink-0 hidden sm:inline" />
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
                <SelectTrigger className="w-full sm:w-[130px] h-11 text-xs sm:text-sm">
                  <Zap className="h-4 w-4 mr-1.5 shrink-0 hidden sm:inline" />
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
                <SelectTrigger className="w-full sm:w-[130px] h-11 text-xs sm:text-sm">
                  <Clock className="h-4 w-4 mr-1.5 shrink-0 hidden sm:inline" />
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

          {(activityFilter !== "all" || paceFilter !== "all" || timeFilter !== "all") && (
            <div className="flex flex-wrap gap-2 mt-3">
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
      <section className="py-10 bg-muted/20 min-h-[50vh]">
        <div className="container-app">
          <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
            <h2 className="text-lg font-semibold">
              {isLoadingPartners
                ? "Loading active members..."
                : `${filteredPartners.length} member${filteredPartners.length === 1 ? "" : "s"} available`}
            </h2>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 text-primary" />
              <span>{userCity}</span>
            </div>
          </div>

          {isLoadingPartners ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="card-elevated p-6 h-72 animate-pulse bg-muted/40" />
              ))}
            </div>
          ) : (
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6"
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
                        unreadCount={unreadBySender[partner.id] || 0}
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
              className="text-center py-16 bg-card rounded-2xl border border-dashed border-border"
            >
              <Users className="h-14 w-14 text-muted-foreground/50 mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">No matching members found</h3>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto text-sm">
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
