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
  Flag,
} from "lucide-react";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useUserLocation } from "@/context/LocationContext";
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
import { moderateContent, logSafetyFlag } from "@/utils/moderation";
import PartnerChatDialog from "@/components/dialogs/PartnerChatDialog";
import ReportModal from "@/components/modals/ReportModal";
import { DatePickerField } from "@/components/ui/date-picker-field";
import { TimeSelectField, formatTimeDisplay } from "@/components/ui/time-select-field";
import { formatDistanceToNow } from "date-fns";

interface PairingRequest {
  id: string;
  senderId: string;
  receiverId: string;
  partnerId: string;
  name: string;
  avatarUrl?: string | null;
  age?: number | null;
  distance: string;
  activityType: string;
  pace: string;
  preferredTime: string;
  message: string;
  sentAt: string;
  rating: number;
}

interface ActivePairing {
  id: string;
  partnerId: string;
  name: string;
  avatarUrl?: string | null;
  activityType: string;
  pace: string;
  preferredTime: string;
  nextSession: string;
  sessionLocation: string;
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

  const [chatPartner, setChatPartner] = useState<{
    id: string;
    name: string;
    avatarUrl?: string | null;
    activityType?: string;
    location?: string;
  } | null>(null);
  const [showChatDialog, setShowChatDialog] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ id: string; name: string; context: string } | null>(null);

  const [showScheduleDialog, setShowScheduleDialog] = useState(false);
  const [selectedPairing, setSelectedPairing] = useState<ActivePairing | null>(null);
  const [sessionDate, setSessionDate] = useState("");
  const [sessionTime, setSessionTime] = useState("");
  const [sessionActivity, setSessionActivity] = useState("Walking & Jogging");
  const [sessionLocation, setSessionLocation] = useState("");
  const [isSavingSession, setIsSavingSession] = useState(false);

  const { location: userCity, isLocating, detectLocation } = useUserLocation();
  const { unreadBySender, unreadTotal } = useUnreadMessages();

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

      // Fetch ALL real pairing_requests involving this user
      const { data: allRows, error: reqErr } = await supabase
        .from("pairing_requests")
        .select("*")
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order("created_at", { ascending: false });

      if (reqErr) {
        console.warn("Error fetching pairing_requests:", reqErr.message);
      }

      const rows = Array.isArray(allRows) ? allRows : [];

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

      // Fetch latest scheduled session messages per partner from public.messages
      const latestSessionByPartner: Record<string, { when: string; where: string }> = {};
      if (profileIds.length > 0) {
        const { data: msgRows } = await supabase
          .from("messages")
          .select("*")
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
          .like("message", "📅 Session Scheduled:%")
          .order("created_at", { ascending: false });

        if (Array.isArray(msgRows)) {
          msgRows.forEach((m: any) => {
            const partnerId = m.sender_id === user.id ? m.receiver_id : m.sender_id;
            if (!latestSessionByPartner[partnerId]) {
              const raw = (m.message || "").replace("📅 Session Scheduled:", "").trim();
              const parts = raw.split(" | Location: ");
              latestSessionByPartner[partnerId] = {
                when: parts[0] || raw,
                where: parts[1] || "Location TBD",
              };
            }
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
            partnerId: row.sender_id,
            name: sender.name || "OutGo Member",
            avatarUrl: sender.avatar_url || null,
            age: sender.age || null,
            distance: sender.location || "Nearby",
            activityType: sender.activity_type || "Walking & Jogging",
            pace: sender.pace || "Moderate",
            preferredTime: sender.preferred_time || "Flexible",
            message: row.message || "Would love to connect and stay active together!",
            sentAt: formatTimeAgo(row.created_at),
            rating: Number(sender.rating) || 5.0,
          });
        } else if (row.status === "pending" && row.sender_id === user.id) {
          const receiver = profileMap[row.receiver_id] || {};
          sentList.push({
            id: row.id,
            senderId: row.sender_id,
            receiverId: row.receiver_id,
            partnerId: row.receiver_id,
            name: receiver.name || "OutGo Member",
            avatarUrl: receiver.avatar_url || null,
            age: receiver.age || null,
            distance: receiver.location || "Nearby",
            activityType: receiver.activity_type || "Walking & Jogging",
            pace: receiver.pace || "Moderate",
            preferredTime: receiver.preferred_time || "Flexible",
            message: row.message || "",
            sentAt: formatTimeAgo(row.created_at),
            rating: Number(receiver.rating) || 5.0,
          });
        } else if (row.status === "accepted") {
          const partnerId = row.sender_id === user.id ? row.receiver_id : row.sender_id;
          const partner = profileMap[partnerId] || {};
          const scheduled = latestSessionByPartner[partnerId];
          activeList.push({
            id: row.id,
            partnerId,
            name: partner.name || "OutGo Member",
            avatarUrl: partner.avatar_url || null,
            activityType: partner.activity_type || "Walking & Jogging",
            pace: partner.pace || "Moderate",
            preferredTime: partner.preferred_time || "Flexible",
            nextSession: scheduled ? scheduled.when : "Schedule your first session",
            sessionLocation: scheduled ? scheduled.where : partner.location || "Not set yet",
            location: partner.location || "Nearby",
            rating: Number(partner.rating) || 5.0,
            sessionsCompleted: Number(partner.completed_pairings) || 0,
          });
        }
      });

      setRequests(incomingList);
      setSent(sentList);
      setPairings(activeList);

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

  const handleOpenChat = (partner: {
    id: string;
    name: string;
    avatarUrl?: string | null;
    activityType?: string;
    location?: string;
  }) => {
    setChatPartner(partner);
    setShowChatDialog(true);
  };

  const handleOpenSchedule = (pairing: ActivePairing) => {
    setSelectedPairing(pairing);
    setSessionActivity(pairing.activityType || "Walking & Jogging");
    setSessionLocation(
      pairing.sessionLocation && pairing.sessionLocation !== "Not set yet"
        ? pairing.sessionLocation
        : pairing.location || (userCity && userCity !== "Detecting location..." ? userCity : "")
    );
    setShowScheduleDialog(true);
  };

  const handleConfirmSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPairing || !sessionDate || !sessionTime || !sessionLocation.trim()) {
      toast.error("Please select a date, time, and meeting location.");
      return;
    }

    const safety = moderateContent(sessionLocation);
    if (!safety.allowed) {
      await logSafetyFlag({
        context: "Session Schedule Location",
        content: sessionLocation,
        category: safety.category || "Blocked Content",
      });
      toast.error("Location text blocked for safety", { description: safety.reason });
      return;
    }

    setIsSavingSession(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please sign in first.");
        return;
      }

      const dateObj = new Date(`${sessionDate}T00:00:00`);
      const dateLabel = Number.isNaN(dateObj.getTime())
        ? sessionDate
        : dateObj.toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          });
      const formattedDate = `${dateLabel}, ${formatTimeDisplay(sessionTime)}`;

      const sessionText = `📅 Session Scheduled: ${sessionActivity} • ${formattedDate} | Location: ${sessionLocation.trim()}`;

      const { error } = await supabase.from("messages").insert({
        sender_id: user.id,
        receiver_id: selectedPairing.partnerId,
        message: sessionText,
        read: false,
      });

      if (error) throw error;

      const myName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split("@")[0] ||
        "Your partner";

      try {
        await supabase.from("notifications").insert({
          user_id: selectedPairing.partnerId,
          type: "reminder",
          title: `New Session Scheduled with ${myName}`,
          message: `${sessionActivity} on ${formattedDate} at ${sessionLocation.trim()}`,
          link: "/my-pairings",
        });
      } catch {}

      toast.success(`Session scheduled with ${selectedPairing.name}!`, {
        description: `${formattedDate} at ${sessionLocation.trim()}`,
      });
      setShowScheduleDialog(false);
      await loadPairings();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save session.");
    } finally {
      setIsSavingSession(false);
    }
  };

  const handleAccept = async (request: PairingRequest) => {
    try {
      const { error } = await supabase
        .from("pairing_requests")
        .update({ status: "accepted" })
        .eq("id", request.id);

      if (error) throw error;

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

      toast.success(`You're now paired with ${request.name}!`, {
        description: "Send a message or schedule your first workout session together.",
      });
      await loadPairings();
      setActiveTab("active");
    } catch (err: any) {
      toast.error(err?.message || "Failed to accept request.");
    }
  };

  const handleDecline = async (requestId: string) => {
    try {
      const { error } = await supabase
        .from("pairing_requests")
        .update({ status: "rejected" })
        .eq("id", requestId);

      if (error) throw error;
      toast.info("Request declined");
      await loadPairings();
    } catch (err: any) {
      toast.error(err?.message || "Failed to decline request.");
    }
  };

  const handleCancelRequest = async (request: PairingRequest) => {
    try {
      const { error } = await supabase
        .from("pairing_requests")
        .delete()
        .eq("id", request.id);
      if (error) throw error;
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
                Manage your activity partners, chat in real time, and schedule sessions
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={loadPairings} title="Refresh pairings">
                <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              </Button>
              <Link to="/find-partner">
                <Button className="gap-2">
                  <UserPlus className="h-4 w-4" />
                  Find Partner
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
            <TabsList className="mb-8 flex-wrap h-auto">
              <TabsTrigger value="active" className="gap-2">
                <Users className="h-4 w-4" />
                Active ({pairings.length})
                {unreadTotal > 0 && (
                  <span className="ml-1 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                )}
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
                      ? `You have ${requests.length} incoming pairing invite${requests.length > 1 ? "s" : ""} waiting for your response!`
                      : "Find a member to connect with and start staying active together!"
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
                        <Link to={`/partner/${pairing.partnerId}`} className="shrink-0">
                          {pairing.avatarUrl ? (
                            <img
                              src={pairing.avatarUrl}
                              alt={pairing.name}
                              className="w-14 h-14 rounded-2xl object-cover"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-primary-foreground text-xl font-bold">
                              {pairing.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </Link>
                        <div className="flex-1 min-w-0">
                          <Link
                            to={`/partner/${pairing.partnerId}`}
                            className="font-semibold text-lg hover:text-primary transition-colors block truncate"
                          >
                            {pairing.name}
                          </Link>
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            <span>{pairing.rating.toFixed(1)}</span>
                            <span>•</span>
                            <span>{pairing.sessionsCompleted} sessions</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5 relative"
                            onClick={() =>
                              handleOpenChat({
                                id: pairing.partnerId,
                                name: pairing.name,
                                avatarUrl: pairing.avatarUrl,
                                activityType: pairing.activityType,
                                location: pairing.location,
                              })
                            }
                          >
                            <MessageCircle className="h-4 w-4 text-primary" />
                            <span>Chat</span>
                            {(unreadBySender[pairing.partnerId] || 0) > 0 && (
                              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 text-muted-foreground hover:text-destructive"
                            title={`Report ${pairing.name}`}
                            onClick={() =>
                              setReportTarget({
                                id: pairing.partnerId,
                                name: pairing.name,
                                context: "Active Pairing",
                              })
                            }
                          >
                            <Flag className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 mb-4">
                        <Badge variant="outline" className="capitalize">{pairing.activityType}</Badge>
                        <Badge variant="outline" className="capitalize">{pairing.pace}</Badge>
                        <Badge variant="outline">{pairing.preferredTime}</Badge>
                      </div>

                      <div className="bg-muted/60 rounded-xl p-4 mb-4 border border-border/60">
                        <div className="flex items-center gap-2 text-sm mb-1.5">
                          <Calendar className="h-4 w-4 text-primary" />
                          <span className="font-medium">Next Session</span>
                        </div>
                        <p className="text-sm text-foreground font-medium mb-1">
                          {pairing.nextSession}
                        </p>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5 text-primary" />
                          <span>{pairing.sessionLocation}</span>
                        </div>
                      </div>

                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => handleOpenSchedule(pairing)}
                      >
                        <Calendar className="h-4 w-4 mr-2 text-primary" />
                        Schedule / Update Session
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
                  description="When another member sends you a pairing request, it will appear right here."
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
                          <Link to={`/partner/${request.partnerId}`} className="shrink-0">
                            {request.avatarUrl ? (
                              <img
                                src={request.avatarUrl}
                                alt={request.name}
                                className="w-14 h-14 rounded-2xl object-cover"
                              />
                            ) : (
                              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-primary-foreground text-xl font-bold">
                                {request.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                          </Link>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <Link
                                to={`/partner/${request.partnerId}`}
                                className="font-semibold hover:text-primary transition-colors"
                              >
                                {request.name}
                              </Link>
                              <span className="text-sm text-muted-foreground">
                                {request.age ? `${request.age} • ` : ""}
                                {request.distance}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2 mb-3">
                              <Badge variant="outline" className="text-xs capitalize">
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
                        <div className="flex gap-2 sm:flex-col shrink-0">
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
                            className="flex-1 sm:flex-none relative gap-1"
                            onClick={() =>
                              handleOpenChat({
                                id: request.partnerId,
                                name: request.name,
                                avatarUrl: request.avatarUrl,
                                activityType: request.activityType,
                                location: request.distance,
                              })
                            }
                          >
                            <MessageCircle className="h-4 w-4" />
                            <span>Message</span>
                            {(unreadBySender[request.partnerId] || 0) > 0 && (
                              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="flex-1 sm:flex-none text-muted-foreground hover:text-destructive"
                            onClick={() => handleDecline(request.id)}
                          >
                            <X className="h-4 w-4 mr-1" />
                            Decline
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="flex-1 sm:flex-none text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              setReportTarget({
                                id: request.partnerId,
                                name: request.name,
                                context: "Incoming Pairing Request",
                              })
                            }
                          >
                            <Flag className="h-3.5 w-3.5 mr-1" />
                            Report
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
                  description="Your sent pairing requests will appear here until accepted."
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
                          <Link to={`/partner/${request.partnerId}`} className="shrink-0">
                            {request.avatarUrl ? (
                              <img
                                src={request.avatarUrl}
                                alt={request.name}
                                className="w-12 h-12 rounded-xl object-cover"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-primary-foreground font-bold">
                                {request.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                          </Link>
                          <div>
                            <Link
                              to={`/partner/${request.partnerId}`}
                              className="font-semibold hover:text-primary transition-colors"
                            >
                              {request.name}
                            </Link>
                            <p className="text-sm text-muted-foreground">
                              {request.activityType} • {request.pace} • Sent {request.sentAt}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">Pending</Badge>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleOpenChat({
                                id: request.partnerId,
                                name: request.name,
                                avatarUrl: request.avatarUrl,
                                activityType: request.activityType,
                                location: request.distance,
                              })
                            }
                          >
                            <MessageCircle className="h-4 w-4 mr-1" />
                            Message
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground hover:text-destructive"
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

      {/* Interactive Schedule Session Dialog */}
      <Dialog open={showScheduleDialog} onOpenChange={setShowScheduleDialog}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Schedule Workout Session</DialogTitle>
            <DialogDescription>
              Propose a meetup time and location with {selectedPairing?.name}. Both of you will see this in Next Session.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmSchedule} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="session-activity">Activity Type</Label>
              <Select value={sessionActivity} onValueChange={setSessionActivity}>
                <SelectTrigger id="session-activity">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Walking & Jogging">Walking &amp; Jogging</SelectItem>
                  <SelectItem value="Fitness & Workouts">Fitness &amp; Workouts</SelectItem>
                  <SelectItem value="Cycling">Cycling</SelectItem>
                  <SelectItem value="Hiking">Hiking</SelectItem>
                  <SelectItem value="Yoga & Wellness">Yoga &amp; Wellness</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="session-date">Date</Label>
                <DatePickerField
                  id="session-date"
                  value={sessionDate}
                  onChange={setSessionDate}
                  minDate={new Date()}
                  placeholder="Pick session date"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="session-time">Start Time</Label>
                <TimeSelectField
                  id="session-time"
                  value={sessionTime}
                  onChange={setSessionTime}
                  placeholder="Select time (AM/PM)"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="session-location">Meeting Spot / Venue</Label>
                <button
                  type="button"
                  onClick={async () => {
                    const loc = await detectLocation(false);
                    if (loc) setSessionLocation(loc);
                  }}
                  disabled={isLocating}
                  className="text-xs text-primary hover:underline flex items-center gap-1"
                >
                  <RefreshCw className={`h-3 w-3 ${isLocating ? "animate-spin" : ""}`} />
                  {isLocating ? "Detecting..." : "Use GPS"}
                </button>
              </div>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="session-location"
                  placeholder="e.g., Millennium Park Gate, Abuja"
                  className="pl-9"
                  value={sessionLocation}
                  onChange={(e) => setSessionLocation(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setShowScheduleDialog(false)}
                disabled={isSavingSession}
              >
                Cancel
              </Button>
              <Button type="submit" className="flex-1 gap-2" disabled={isSavingSession}>
                {isSavingSession ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    Confirm Session
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Real-Time Direct Chat Dialog */}
      <PartnerChatDialog
        open={showChatDialog}
        onOpenChange={setShowChatDialog}
        partner={chatPartner}
      />

      {/* Report Modal */}
      {reportTarget && (
        <ReportModal
          open={Boolean(reportTarget)}
          onOpenChange={(val) => !val && setReportTarget(null)}
          targetType="user"
          targetId={reportTarget.id}
          targetName={reportTarget.name}
          targetUserId={reportTarget.id}
          context={reportTarget.context}
        />
      )}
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
