import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Link, useSearchParams } from "react-router-dom";
import {
  Users,
  UserPlus,
  Check,
  X,
  MessageCircle,
  Calendar,
  MapPin,
  Star,
  Clock,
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";

interface PairingRequest {
  id: string;
  senderId?: string;
  receiverId?: string;
  name: string;
  avatarUrl?: string | null;
  age: number;
  distance: string;
  activityType: string;
  pace: string;
  preferredTime: string;
  message: string;
  sentAt: string;
  rating: number;
  isDb?: boolean;
}

interface ActivePairing {
  id: string;
  partnerId?: string;
  name: string;
  avatarUrl?: string | null;
  activityType: string;
  pace: string;
  preferredTime: string;
  nextSession: string;
  location: string;
  rating: number;
  sessionsCompleted: number;
}

const MyPairings = () => {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "active";
  const [activeTab, setActiveTab] = useState(initialTab);
  const [hasManuallySwitchedTab, setHasManuallySwitchedTab] = useState(Boolean(searchParams.get("tab")));
  const [requests, setRequests] = useState<PairingRequest[]>([]);
  const [sent, setSent] = useState<PairingRequest[]>([]);
  const [pairings, setPairings] = useState<ActivePairing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showScheduleDialog, setShowScheduleDialog] = useState(false);
  const [selectedPairing, setSelectedPairing] = useState<ActivePairing | null>(null);

  const loadPairings = useCallback(async () => {
    setIsLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setRequests([]);
        setSent([]);
        setPairings([]);
        setIsLoading(false);
        return;
      }

      // Fetch all pairing_requests involving the current user
      const { data: allRows, error: reqErr } = await supabase
        .from("pairing_requests")
        .select("*")
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order("created_at", { ascending: false });

      if (reqErr) {
        console.warn("Error fetching pairing_requests:", reqErr.message);
      }

      const rows = Array.isArray(allRows) ? allRows : [];

      // Collect all counterpart profile IDs
      const profileIds = Array.from(
        new Set(
          rows
            .flatMap((r: any) => [r.sender_id, r.receiver_id])
            .filter((pid: string) => pid && pid !== user.id)
        )
      );

      let profileMap: Record<string, any> = {};
      if (profileIds.length > 0) {
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("*")
          .in("id", profileIds);

        if (Array.isArray(profilesData)) {
          profilesData.forEach((p: any) => {
            profileMap[p.id] = p;
          });
        }
      }

      const formatTimeAgo = (iso?: string) => {
        if (!iso) return "Recently";
        try {
          return formatDistanceToNow(new Date(iso), { addSuffix: true });
        } catch {
          return "Recently";
        }
      };

      const incomingList: PairingRequest[] = [];
      const sentList: PairingRequest[] = [];
      const activeList: ActivePairing[] = [];

      rows.forEach((row: any) => {
        if (row.status === "pending" && row.receiver_id === user.id) {
          const sender = profileMap[row.sender_id] || {};
          incomingList.push({
            id: row.id,
            senderId: row.sender_id,
            receiverId: row.receiver_id,
            name: sender.name || "OutGo Member",
            avatarUrl: sender.avatar_url || null,
            age: sender.age || 25,
            distance: sender.location || "Nearby",
            activityType: sender.activity_type || "Walking & Jogging",
            pace: sender.pace || "Moderate",
            preferredTime: sender.preferred_time || "Flexible",
            message: row.message || "Would love to connect and stay active together!",
            sentAt: formatTimeAgo(row.created_at),
            rating: Number(sender.rating) || 5.0,
            isDb: true,
          });
        } else if (row.status === "pending" && row.sender_id === user.id) {
          const receiver = profileMap[row.receiver_id] || {};
          sentList.push({
            id: row.id,
            senderId: row.sender_id,
            receiverId: row.receiver_id,
            name: receiver.name || "OutGo Member",
            avatarUrl: receiver.avatar_url || null,
            age: receiver.age || 25,
            distance: receiver.location || "Nearby",
            activityType: receiver.activity_type || "Walking & Jogging",
            pace: receiver.pace || "Moderate",
            preferredTime: receiver.preferred_time || "Flexible",
            message: row.message || "",
            sentAt: formatTimeAgo(row.created_at),
            rating: Number(receiver.rating) || 5.0,
            isDb: true,
          });
        } else if (row.status === "accepted") {
          const partnerId = row.sender_id === user.id ? row.receiver_id : row.sender_id;
          const partner = profileMap[partnerId] || {};
          activeList.push({
            id: row.id,
            partnerId,
            name: partner.name || "OutGo Member",
            avatarUrl: partner.avatar_url || null,
            activityType: partner.activity_type || "Walking & Jogging",
            pace: partner.pace || "Moderate",
            preferredTime: partner.preferred_time || "Flexible",
            nextSession: "Schedule your first session",
            location: partner.location || "Nearby",
            rating: Number(partner.rating) || 5.0,
            sessionsCompleted: Number(partner.completed_pairings) || 0,
          });
        }
      });

      // Merge any local fallback sent requests for community demo cards
      try {
        const storedSent = JSON.parse(localStorage.getItem("outgo_user_pairings_sent") || "[]");
        if (Array.isArray(storedSent) && storedSent.length > 0) {
          const existingNames = new Set([
            ...sentList.map((s) => s.name.toLowerCase()),
            ...activeList.map((a) => a.name.toLowerCase()),
          ]);
          storedSent.forEach((item: any) => {
            if (item.name && !existingNames.has(item.name.toLowerCase())) {
              sentList.push({ ...item, isDb: false });
            }
          });
        }
      } catch (e) {
        console.warn("Could not parse local sent pairings:", e);
      }

      setRequests(incomingList);
      setSent(sentList);
      setPairings(activeList);

      // Automatically open Incoming tab if user has incoming requests and no active pairings yet
      if (!hasManuallySwitchedTab && incomingList.length > 0 && activeList.length === 0) {
        setActiveTab("incoming");
      }
    } catch (err) {
      console.warn("Load pairings error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [hasManuallySwitchedTab]);

  useEffect(() => {
    loadPairings();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadPairings();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadPairings]);

  const handleAccept = async (request: PairingRequest) => {
    try {
      if (request.isDb) {
        const { error } = await supabase
          .from("pairing_requests")
          .update({ status: "accepted" })
          .eq("id", request.id);

        if (error) throw error;

        // Notify the sender that their pairing request was accepted
        if (request.senderId) {
          try {
            const {
              data: { user },
            } = await supabase.auth.getUser();
            const myName =
              user?.user_metadata?.full_name ||
              user?.user_metadata?.name ||
              "Your partner";
            await supabase.from("notifications").insert({
              user_id: request.senderId,
              type: "pairing",
              title: "Pairing Request Accepted! 🎉",
              message: `${myName} accepted your pairing request. You are now connected!`,
              link: "/my-pairings",
            });
          } catch {}
        }
      }

      toast.success(`You're now paired with ${request.name}!`, {
        description: "Schedule your first session together.",
      });
      await loadPairings();
      setActiveTab("active");
    } catch (err: any) {
      toast.error(err?.message || "Failed to accept request.");
    }
  };

  const handleDecline = async (requestId: string, isDb?: boolean) => {
    try {
      if (isDb) {
        const { error } = await supabase
          .from("pairing_requests")
          .update({ status: "rejected" })
          .eq("id", requestId);

        if (error) throw error;
      }
      toast.info("Request declined");
      await loadPairings();
    } catch (err: any) {
      toast.error(err?.message || "Failed to decline request.");
    }
  };

  const handleCancelRequest = async (request: PairingRequest) => {
    try {
      if (request.isDb) {
        const { error } = await supabase
          .from("pairing_requests")
          .delete()
          .eq("id", request.id);
        if (error) throw error;
      } else {
        const stored = JSON.parse(localStorage.getItem("outgo_user_pairings_sent") || "[]");
        const filtered = stored.filter((r: any) => r.id !== request.id);
        localStorage.setItem("outgo_user_pairings_sent", JSON.stringify(filtered));
      }
      toast.info("Request cancelled");
      await loadPairings();
    } catch (err: any) {
      toast.error(err?.message || "Failed to cancel request.");
    }
  };

  return (
    <Layout>
      {/* Header */}
      <section className="pt-28 pb-8 border-b border-border">
        <div className="container-app">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-2">My Pairings</h1>
              <p className="text-muted-foreground">
                Manage your activity partners and pairing requests
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={loadPairings} title="Refresh pairings">
                <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              </Button>
              <Link to="/find-partner">
                <Button className="gap-2">
                  <UserPlus className="h-4 w-4" />
                  Find New Partner
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Content */}
      <section className="py-8">
        <div className="container-app">
          <Tabs
            value={activeTab}
            onValueChange={(val) => {
              setHasManuallySwitchedTab(true);
              setActiveTab(val);
            }}
            className="w-full"
          >
            <TabsList className="mb-8">
              <TabsTrigger value="active" className="gap-2">
                <Users className="h-4 w-4" />
                Active ({pairings.length})
              </TabsTrigger>
              <TabsTrigger value="incoming" className="gap-2">
                <UserPlus className="h-4 w-4" />
                Incoming ({requests.length})
                {requests.length > 0 && (
                  <span className="ml-1 w-2 h-2 rounded-full bg-primary animate-pulse" />
                )}
              </TabsTrigger>
              <TabsTrigger value="sent" className="gap-2">
                <Clock className="h-4 w-4" />
                Sent ({sent.length})
              </TabsTrigger>
            </TabsList>

            {/* Active Pairings */}
            <TabsContent value="active">
              {pairings.length === 0 ? (
                <EmptyState
                  title="No active pairings yet"
                  description={
                    requests.length > 0
                      ? `You have ${requests.length} incoming pairing request${requests.length > 1 ? "s" : ""} waiting for your response!`
                      : "Find an activity partner to start walking or jogging together!"
                  }
                  action={
                    requests.length > 0 ? (
                      <Button onClick={() => setActiveTab("incoming")}>
                        View Incoming Requests ({requests.length})
                      </Button>
                    ) : (
                      <Link to="/find-partner">
                        <Button>Find Partners</Button>
                      </Link>
                    )
                  }
                />
              ) : (
                <div className="grid md:grid-cols-2 gap-6">
                  {pairings.map((pairing) => (
                    <motion.div
                      key={pairing.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="card-elevated p-6"
                    >
                      <div className="flex items-start gap-4 mb-4">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-primary-foreground text-xl font-bold">
                          {pairing.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-lg">{pairing.name}</h3>
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
                            <span>{pairing.rating}</span>
                            <span>•</span>
                            <span>{pairing.sessionsCompleted} sessions</span>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setSelectedPairing(pairing);
                            setShowScheduleDialog(true);
                          }}
                        >
                          <MessageCircle className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="flex flex-wrap gap-2 mb-4">
                        <Badge variant="outline">{pairing.activityType}</Badge>
                        <Badge variant="outline" className="capitalize">{pairing.pace}</Badge>
                        <Badge variant="outline">{pairing.preferredTime}</Badge>
                      </div>

                      <div className="bg-muted rounded-xl p-4 mb-4">
                        <div className="flex items-center gap-2 text-sm mb-2">
                          <Calendar className="h-4 w-4 text-primary" />
                          <span className="font-medium">Next Session</span>
                        </div>
                        <p className="text-sm text-muted-foreground mb-1">
                          {pairing.nextSession}
                        </p>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5" />
                          <span>{pairing.location}</span>
                        </div>
                      </div>

                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => {
                          setSelectedPairing(pairing);
                          setShowScheduleDialog(true);
                        }}
                      >
                        <Calendar className="h-4 w-4 mr-2" />
                        Schedule Session
                      </Button>
                    </motion.div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Incoming Requests */}
            <TabsContent value="incoming">
              {requests.length === 0 ? (
                <EmptyState
                  title="No pending incoming requests"
                  description="When someone sends you a pairing request, it will appear here."
                  action={
                    <Link to="/find-partner">
                      <Button variant="outline">Browse Partners</Button>
                    </Link>
                  }
                />
              ) : (
                <div className="space-y-4">
                  {requests.map((request) => (
                    <motion.div
                      key={request.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="card-elevated p-6"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                        <div className="flex items-start gap-4 flex-1">
                          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-primary-foreground text-xl font-bold shrink-0">
                            {request.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <h3 className="font-semibold">{request.name}</h3>
                              <span className="text-sm text-muted-foreground">
                                {request.age} • {request.distance}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2 mb-3">
                              <Badge variant="outline" className="text-xs">
                                {request.activityType}
                              </Badge>
                              <Badge variant="outline" className="text-xs capitalize">
                                {request.pace}
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {request.preferredTime}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              "{request.message}"
                            </p>
                            <p className="text-xs text-muted-foreground mt-2">
                              Received {request.sentAt}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-2 sm:flex-col">
                          <Button
                            size="sm"
                            className="flex-1 sm:flex-none"
                            onClick={() => handleAccept(request)}
                          >
                            <Check className="h-4 w-4 mr-1" />
                            Accept
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 sm:flex-none"
                            onClick={() => handleDecline(request.id, request.isDb)}
                          >
                            <X className="h-4 w-4 mr-1" />
                            Decline
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Sent Requests */}
            <TabsContent value="sent">
              {sent.length === 0 ? (
                <EmptyState
                  title="No pending sent requests"
                  description="Your sent pairing requests will appear here."
                  action={
                    <Link to="/find-partner">
                      <Button>Find Partners</Button>
                    </Link>
                  }
                />
              ) : (
                <div className="space-y-4">
                  {sent.map((request) => (
                    <motion.div
                      key={request.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="card-elevated p-6"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                        <div className="flex items-center gap-4 flex-1">
                          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-primary-foreground font-bold shrink-0">
                            {request.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h3 className="font-semibold">{request.name}</h3>
                            <p className="text-sm text-muted-foreground">
                              {request.activityType} • {request.pace} • Sent {request.sentAt}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge variant="secondary">Pending</Badge>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCancelRequest(request)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </section>

      {/* Schedule Dialog */}
      <Dialog open={showScheduleDialog} onOpenChange={setShowScheduleDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule a Session</DialogTitle>
            <DialogDescription>
              Pick a time and location for your next {selectedPairing?.activityType.toLowerCase()} session with {selectedPairing?.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 text-center text-muted-foreground">
            <Calendar className="h-12 w-12 mx-auto mb-4 text-primary" />
            <p>Calendar integration coming soon!</p>
            <p className="text-sm">For now, coordinate your meetup in {selectedPairing?.location || "your area"} directly with {selectedPairing?.name}.</p>
          </div>
          <Button onClick={() => setShowScheduleDialog(false)}>Got it</Button>
        </DialogContent>
      </Dialog>
    </Layout>
  );
};

const EmptyState = ({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) => (
  <div className="text-center py-16">
    <Users className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
    <h3 className="text-xl font-semibold mb-2">{title}</h3>
    <p className="text-muted-foreground mb-6">{description}</p>
    {action}
  </div>
);

export default MyPairings;
