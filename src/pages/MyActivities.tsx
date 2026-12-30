import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Link, useSearchParams } from "react-router-dom";
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  X,
  ChevronRight,
  CheckCircle2,
  Plus,
  TrendingUp,
  DollarSign,
  Activity as ActivityIcon,
  RefreshCw,
} from "lucide-react";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchOwnerInteractions,
  formatMoney,
  getPlatformFeeConfig,
  ServiceOrActivityInteraction,
} from "@/lib/payments";
import { formatTimeDisplay } from "@/components/ui/time-select-field";
import { formatDistanceToNow } from "date-fns";
import yogaImage from "@/assets/activity-yoga.jpg";
import runningImage from "@/assets/activity-running.jpg";
import campingImage from "@/assets/activity-camping.jpg";
import gymImage from "@/assets/activity-gym.jpg";

interface ActivityRow {
  id: string;
  title: string;
  category: string;
  image: string;
  location: string;
  date: string;
  time: string;
  status: "upcoming" | "completed" | "cancelled";
  organizer: string;
  price?: number;
  registered?: number;
  capacity?: number;
}

const getCategoryImg = (cat?: string) => {
  const c = (cat || "").toLowerCase();
  if (c.includes("yoga") || c.includes("wellness")) return yogaImage;
  if (c.includes("camp") || c.includes("hik")) return campingImage;
  if (c.includes("gym") || c.includes("fit")) return gymImage;
  return runningImage;
};

const MyActivities = () => {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "upcoming";
  const [activeTab, setActiveTab] = useState(initialTab);
  const feeConfig = getPlatformFeeConfig();

  const [joinedActivities, setJoinedActivities] = useState<ActivityRow[]>([]);
  const [createdActivities, setCreatedActivities] = useState<ActivityRow[]>([]);
  const [creatorInteractions, setCreatorInteractions] = useState<ServiceOrActivityInteraction[]>([]);
  const [selectedItem, setSelectedItem] = useState<ActivityRow | null>(null);
  const [showOptOutDialog, setShowOptOutDialog] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      // 1. Joined activities from localStorage + Supabase user_events
      let joinedList: ActivityRow[] = [];
      try {
        const localJoined = JSON.parse(localStorage.getItem("outgo_user_joined_activities") || "[]");
        if (Array.isArray(localJoined)) {
          joinedList = localJoined;
        }
      } catch {}

      if (user) {
        try {
          const { data: userEventRows } = await supabase
            .from("user_events")
            .select("event_id, events(*)")
            .eq("user_id", user.id);

          if (Array.isArray(userEventRows)) {
            const existingIds = new Set(joinedList.map((a) => a.id));
            userEventRows.forEach((row: any) => {
              const ev = row.events;
              if (ev && !existingIds.has(ev.id)) {
                joinedList.push({
                  id: ev.id,
                  title: ev.title,
                  category: ev.category || "Activity",
                  image: ev.image_url || getCategoryImg(ev.category),
                  location: ev.location || "Local Venue",
                  date: ev.date || "Upcoming",
                  time: ev.time || "TBD",
                  status: (ev.status as any) || "upcoming",
                  organizer: ev.organizer || "Host",
                  price: Number(ev.price) || 0,
                });
              }
            });
          }
        } catch {}
      }

      setJoinedActivities(joinedList);

      // 2. Activities created by current user (from Supabase events + localStorage)
      let createdList: ActivityRow[] = [];
      if (user) {
        try {
          const { data: dbCreated } = await supabase
            .from("events")
            .select("*")
            .eq("created_by", user.id)
            .order("date", { ascending: true });

          if (Array.isArray(dbCreated)) {
            createdList = dbCreated.map((ev: any) => ({
              id: ev.id,
              title: ev.title,
              category: ev.category || "Activity",
              image: ev.image_url || getCategoryImg(ev.category),
              location: ev.location || "Local Venue",
              date: ev.date || "Upcoming",
              time: ev.time || "TBD",
              status: (ev.status as any) || "upcoming",
              organizer: ev.organizer || "You",
              price: Number(ev.price) || 0,
              registered: Number(ev.registered) || 1,
              capacity: Number(ev.capacity) || 20,
            }));
          }
        } catch {}
      }

      try {
        const localCreated = JSON.parse(localStorage.getItem("outgo_user_created_activities") || "[]");
        if (Array.isArray(localCreated)) {
          const seenTitles = new Set(createdList.map((c) => `${c.title}-${c.date}`));
          localCreated.forEach((a: any) => {
            if (!user || a.organizer?.id === user.id || !a.organizer?.id) {
              const key = `${a.title}-${a.date}`;
              if (!seenTitles.has(key)) {
                createdList.push({
                  id: a.id,
                  title: a.title,
                  category: a.category || "Activity",
                  image: a.image || getCategoryImg(a.category),
                  location: a.location,
                  date: a.date,
                  time: a.time,
                  status: "upcoming",
                  organizer: a.organizer?.name || "You",
                  price: Number(a.price) || 0,
                  registered: Number(a.participants) || 1,
                  capacity: Number(a.maxParticipants) || 20,
                });
              }
            }
          });
        }
      } catch {}

      setCreatedActivities(createdList);

      // 3. Load Creator Interaction Details (RSVPs, paid tickets, fee deductions, messages)
      const interactions = await fetchOwnerInteractions("activity");
      setCreatorInteractions(interactions);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleOptOut = async () => {
    if (!selectedItem) return;
    try {
      const joinedKey = "outgo_user_joined_activities";
      const stored = JSON.parse(localStorage.getItem(joinedKey) || "[]");
      localStorage.setItem(
        joinedKey,
        JSON.stringify(stored.filter((a: any) => a.id !== selectedItem.id))
      );

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user && /^[0-9a-f]{8}-/i.test(selectedItem.id)) {
        await supabase
          .from("user_events")
          .delete()
          .match({ user_id: user.id, event_id: selectedItem.id });
      }
      setJoinedActivities((prev) => prev.filter((a) => a.id !== selectedItem.id));
      toast.success(`Opted out of "${selectedItem.title}"`);
    } catch {
      toast.error("Could not update registration.");
    } finally {
      setShowOptOutDialog(false);
      setSelectedItem(null);
    }
  };

  const totalGross = creatorInteractions.reduce((sum, i) => sum + (i.amountPaid || 0), 0);
  const totalFee = creatorInteractions.reduce((sum, i) => sum + (i.platformFeeAmount || 0), 0);
  const totalNet = creatorInteractions.reduce((sum, i) => sum + (i.netPayout || 0), 0);

  return (
    <Layout>
      <section className="py-10 bg-muted/30 min-h-screen">
        <div className="container-app">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8"
          >
            <div>
              <h1 className="text-3xl font-bold tracking-tight mb-1">My Activities &amp; Hosting</h1>
              <p className="text-muted-foreground text-sm sm:text-base">
                Track activities you joined and monitor participant interactions on events you created.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="outline" size="icon" onClick={loadAll} title="Refresh">
                <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              </Button>
              <Link to="/create">
                <Button className="gap-2 rounded-xl">
                  <Plus className="h-4 w-4" />
                  Create Activity
                </Button>
              </Link>
            </div>
          </motion.div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="upcoming" className="gap-2">
                <Calendar className="h-4 w-4" />
                Joined ({joinedActivities.length})
              </TabsTrigger>
              <TabsTrigger value="created" className="gap-2">
                <ActivityIcon className="h-4 w-4" />
                Created by Me ({createdActivities.length})
                {creatorInteractions.length > 0 && (
                  <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0">
                    {creatorInteractions.length} interactions
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>

            {/* Joined Activities Tab */}
            <TabsContent value="upcoming" className="space-y-4">
              {joinedActivities.length === 0 ? (
                <div className="text-center py-16 bg-card rounded-2xl border border-dashed border-border">
                  <Calendar className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
                  <h3 className="font-semibold text-lg mb-1">No joined activities yet</h3>
                  <p className="text-sm text-muted-foreground mb-5">
                    Explore workouts, hikes, and group sessions near you to book your first spot.
                  </p>
                  <Link to="/discover">
                    <Button>Discover Activities</Button>
                  </Link>
                </div>
              ) : (
                joinedActivities.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row gap-4 p-4 bg-card rounded-2xl border border-border"
                  >
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full sm:w-36 h-36 rounded-xl object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Badge variant="outline" className="text-xs bg-primary/5 text-primary border-primary/20">
                            {item.category}
                          </Badge>
                          <h3 className="font-semibold text-lg mt-2 truncate">{item.title}</h3>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive shrink-0"
                          onClick={() => {
                            setSelectedItem(item);
                            setShowOptOutDialog(true);
                          }}
                        >
                          <X className="h-5 w-5" />
                        </Button>
                      </div>
                      <div className="flex flex-wrap gap-3 mt-2 text-xs sm:text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4 text-primary" />
                          {item.date}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-4 w-4 text-primary" />
                          {formatTimeDisplay(item.time)}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin className="h-4 w-4 text-primary" />
                          {item.location}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/60">
                        <span className="text-xs text-muted-foreground">
                          Hosted by <strong className="text-foreground">{item.organizer}</strong>
                        </span>
                        <Link to={`/activity/${item.id}`}>
                          <Button variant="outline" size="sm" className="gap-1">
                            View Details
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </TabsContent>

            {/* Creator Events + Full Interaction Details Tab */}
            <TabsContent value="created" className="space-y-6">
              {/* Creator Metrics Summary */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-card border border-border rounded-2xl p-4">
                  <p className="text-xs text-muted-foreground">Activities Created</p>
                  <p className="text-2xl font-bold mt-1">{createdActivities.length}</p>
                </div>
                <div className="bg-card border border-border rounded-2xl p-4">
                  <p className="text-xs text-muted-foreground">User Interactions</p>
                  <p className="text-2xl font-bold mt-1 text-primary">{creatorInteractions.length}</p>
                </div>
                <div className="bg-card border border-border rounded-2xl p-4">
                  <p className="text-xs text-muted-foreground">Gross Bookings</p>
                  <p className="text-2xl font-bold mt-1">
                    {formatMoney(totalGross, feeConfig.currency)}
                  </p>
                </div>
                <div className="bg-card border border-border rounded-2xl p-4">
                  <p className="text-xs text-muted-foreground">
                    Net Earnings (after fees)
                  </p>
                  <p className="text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
                    {formatMoney(totalNet, feeConfig.currency)}
                  </p>
                  {totalFee > 0 && (
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Platform fee: -{formatMoney(totalFee, feeConfig.currency)}
                    </p>
                  )}
                </div>
              </div>

              {/* Created Activity Listings */}
              <div className="space-y-3">
                <h2 className="text-lg font-semibold">Your Published Activities</h2>
                {createdActivities.length === 0 ? (
                  <div className="text-center py-12 bg-card rounded-2xl border border-dashed border-border">
                    <Users className="h-10 w-10 mx-auto text-muted-foreground/50 mb-3" />
                    <p className="text-sm text-muted-foreground mb-4">
                      You haven't created any activities yet.
                    </p>
                    <Link to="/create">
                      <Button size="sm">Create Your First Activity</Button>
                    </Link>
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 gap-4">
                    {createdActivities.map((act) => (
                      <div
                        key={act.id}
                        className="bg-card border border-border rounded-2xl p-4 flex gap-4 items-center"
                      >
                        <img
                          src={act.image}
                          alt={act.title}
                          className="w-20 h-20 rounded-xl object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant="outline" className="text-[10px]">
                              {act.category}
                            </Badge>
                            <Badge variant="secondary" className="text-[10px]">
                              {act.price && act.price > 0
                                ? formatMoney(act.price, feeConfig.currency)
                                : "Free"}
                            </Badge>
                          </div>
                          <h3 className="font-semibold text-sm truncate">{act.title}</h3>
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            {act.date} • {formatTimeDisplay(act.time)} • {act.location}
                          </p>
                          <div className="flex items-center justify-between mt-2">
                            <span className="text-xs text-primary font-medium">
                              {act.registered || 1} / {act.capacity || 20} spots filled
                            </span>
                            <Link to={`/activity/${act.id}`} className="text-xs text-primary hover:underline">
                              Open Page
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Participant Interactions Log */}
              <div className="space-y-3">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-primary" />
                  Participant Interactions &amp; Bookings
                </h2>
                {creatorInteractions.length === 0 ? (
                  <div className="text-center py-10 bg-card rounded-2xl border border-dashed border-border text-sm text-muted-foreground">
                    When members RSVP, purchase paid tickets, or message you about your created activities, every interaction will appear here.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {creatorInteractions.map((inter) => {
                      let timeStr = "Just now";
                      try {
                        timeStr = formatDistanceToNow(new Date(inter.createdAt), { addSuffix: true });
                      } catch {}
                      return (
                        <div
                          key={inter.id}
                          className="bg-card border border-border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm">{inter.actorName}</span>
                              {inter.actorEmail && (
                                <span className="text-xs text-muted-foreground">({inter.actorEmail})</span>
                              )}
                              <Badge variant="outline" className="text-[10px] capitalize">
                                {inter.interactionType.replace("_", " ")}
                              </Badge>
                            </div>
                            <p className="text-xs font-medium text-primary mt-0.5 truncate">
                              Activity: {inter.targetTitle}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1 break-words">
                              {inter.details}
                            </p>
                          </div>
                          <div className="text-left sm:text-right shrink-0">
                            {inter.amountPaid && inter.amountPaid > 0 ? (
                              <div>
                                <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                                  +{formatMoney(inter.netPayout || 0, inter.currency || feeConfig.currency)} net
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  Gross {formatMoney(inter.amountPaid, inter.currency || feeConfig.currency)} (-{inter.platformFeePercent}% fee)
                                </p>
                              </div>
                            ) : (
                              <Badge variant="secondary" className="text-xs">
                                Confirmed
                              </Badge>
                            )}
                            <p className="text-[11px] text-muted-foreground mt-1">{timeStr}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </section>

      <Dialog open={showOptOutDialog} onOpenChange={setShowOptOutDialog}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Cancel Registration?</DialogTitle>
            <DialogDescription>
              Are you sure you want to leave "{selectedItem?.title}"?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowOptOutDialog(false)}>
              Keep Spot
            </Button>
            <Button variant="destructive" onClick={handleOptOut}>
              Yes, Leave Activity
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
};

export default MyActivities;
