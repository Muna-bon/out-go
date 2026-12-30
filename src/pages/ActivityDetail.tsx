import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  MapPin,
  Calendar,
  Clock,
  Users,
  Share2,
  Heart,
  MessageCircle,
  CheckCircle,
  Star,
  ChevronRight,
  Send,
  Flag,
  CreditCard,
  RefreshCw,
} from "lucide-react";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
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
import { requireCompleteProfile } from "@/utils/profileValidation";
import { moderateContent, logSafetyFlag } from "@/utils/moderation";
import {
  formatMoney,
  getPlatformFeeConfig,
  recordInteractionAndTransaction,
} from "@/lib/payments";
import { formatTimeDisplay } from "@/components/ui/time-select-field";
import PaymentCheckoutModal from "@/components/modals/PaymentCheckoutModal";
import ReportModal from "@/components/modals/ReportModal";
import yogaImage from "@/assets/activity-yoga.jpg";
import runningImage from "@/assets/activity-running.jpg";
import campingImage from "@/assets/activity-camping.jpg";
import gymImage from "@/assets/activity-gym.jpg";

interface ActivityDetailModel {
  id: string;
  title: string;
  category: string;
  image: string;
  location: string;
  address: string;
  date: string;
  time: string;
  duration: string;
  participants: number;
  maxParticipants: number;
  price: number;
  organizer: { id?: string; name: string; avatar?: string; rating: number; activitiesHosted: number };
  description: string;
  requirements: string[];
  included: string[];
  attendees: { name: string; avatar?: string }[];
  isDbEvent?: boolean;
}

const showcaseActivitiesData: Record<string, ActivityDetailModel> = {
  "1": {
    id: "1",
    title: "Sunrise Park Flow & Mindfulness",
    category: "Wellness",
    image: yogaImage,
    location: "Central Park Trails",
    address: "Central Park West, Main Lawn",
    date: "Every Saturday",
    time: "6:30 AM",
    duration: "1.5 hours",
    participants: 18,
    maxParticipants: 25,
    price: 0,
    organizer: { name: "Wellness Collective", rating: 4.9, activitiesHosted: 24 },
    description:
      "Start your weekend with an invigorating sunrise yoga & mobility session. All-levels practice combining breathwork and outdoor flow.",
    requirements: ["Yoga mat", "Comfortable clothing", "Water bottle", "Arrive 10 minutes early"],
    included: ["Guided yoga session", "Breathing exercises", "Community cool-down"],
    attendees: [{ name: "OutGo Host" }],
  },
  "2": {
    id: "2",
    title: "Morning Pace Group Run Club",
    category: "Walking & Jogging",
    image: runningImage,
    location: "City Waterfront Route",
    address: "Waterfront Promenade Trailhead",
    date: "Tue & Thu",
    time: "7:00 AM",
    duration: "1 hour",
    participants: 14,
    maxParticipants: 20,
    price: 0,
    organizer: { name: "OutGo Run Club", rating: 4.8, activitiesHosted: 32 },
    description:
      "Join our supportive running & brisk walking club with clear pace groups for beginners, intermediate joggers, and fast-paced runners.",
    requirements: ["Running shoes", "Athletic wear", "Water bottle"],
    included: ["Pace groups", "Route guidance", "Post-run stretching"],
    attendees: [{ name: "OutGo Host" }],
  },
  "3": {
    id: "3",
    title: "Weekend Trail & Outdoor Retreat",
    category: "Camping",
    image: campingImage,
    location: "Highland Valley Reserve",
    address: "Highland Trailhead Campgrounds",
    date: "Weekends",
    time: "8:00 AM",
    duration: "1 day",
    participants: 10,
    maxParticipants: 14,
    price: 5000,
    organizer: { name: "Trailhead Crew", rating: 4.9, activitiesHosted: 18 },
    description:
      "Guided day hike and outdoor wilderness camp skills experience with group lunch and scenic trail routes.",
    requirements: ["Hiking shoes", "Daypack", "Reusable bottle"],
    included: ["Trail guide", "Camp snacks & hydration", "Group safety gear"],
    attendees: [{ name: "Trailhead Lead" }],
  },
  "4": {
    id: "4",
    title: "Full-Body Group HIIT Session",
    category: "Fitness",
    image: gymImage,
    location: "Partner Studios Downtown",
    address: "Downtown Athletic Floor",
    date: "Weekdays",
    time: "5:30 PM",
    duration: "45 minutes",
    participants: 15,
    maxParticipants: 20,
    price: 3500,
    organizer: { name: "Strength Lab", rating: 4.7, activitiesHosted: 40 },
    description:
      "High-energy coach-led interval session focused on functional strength, cardio conditioning, and accountability.",
    requirements: ["Indoor training shoes", "Towel", "Water bottle"],
    included: ["Certified coach", "All training equipment", "Cool-down mobility"],
    attendees: [{ name: "Coach Lead" }],
  },
};

const categoryDefaultImg = (cat?: string): string => {
  const c = (cat || "").toLowerCase();
  if (c.includes("yoga") || c.includes("wellness")) return yogaImage;
  if (c.includes("camp") || c.includes("hik")) return campingImage;
  if (c.includes("gym") || c.includes("fit")) return gymImage;
  return runningImage;
};

const ActivityDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const feeConfig = getPlatformFeeConfig();

  const [activity, setActivity] = useState<ActivityDetailModel | null>(
    id && showcaseActivitiesData[id] ? showcaseActivitiesData[id] : null
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(!(id && showcaseActivitiesData[id]));
  const [isLiked, setIsLiked] = useState(false);
  const [hasJoined, setHasJoined] = useState(false);
  const [showJoinDialog, setShowJoinDialog] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [showMessageDialog, setShowMessageDialog] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<{ text: string; fromMe: boolean; time: string }[]>([]);

  useEffect(() => {
    if (!id) {
      setIsLoading(false);
      return;
    }

    const loadActivity = async () => {
      try {
        const { data: authRes } = await supabase.auth.getUser();
        const uid = authRes?.user?.id || null;
        setCurrentUserId(uid);

        if (uid && /^[0-9a-f]{8}-/i.test(id)) {
          const { data: regRow } = await supabase
            .from("user_events")
            .select("id")
            .eq("user_id", uid)
            .eq("event_id", id)
            .maybeSingle();
          if (regRow) setHasJoined(true);
        }
      } catch {}

      // 1. Check showcase presets
      if (showcaseActivitiesData[id]) {
        setActivity(showcaseActivitiesData[id]);
        setIsLoading(false);
        return;
      }

      // 2. Check user-created activities in localStorage
      try {
        const stored = JSON.parse(localStorage.getItem("outgo_user_created_activities") || "[]");
        const localMatch = stored.find((a: any) => a.id === id);
        if (localMatch) {
          setActivity({
            id: localMatch.id,
            title: localMatch.title,
            category: localMatch.category || "Fitness",
            image: localMatch.image || categoryDefaultImg(localMatch.category),
            location: localMatch.location,
            address: localMatch.location,
            date: localMatch.date,
            time: localMatch.time,
            duration: `${localMatch.duration || 60} mins`,
            participants: localMatch.participants || 1,
            maxParticipants: localMatch.maxParticipants || 20,
            price: Number(localMatch.price) || 0,
            organizer: {
              id: localMatch.organizer?.id,
              name: localMatch.organizer?.name || "OutGo Host",
              avatar: localMatch.organizer?.avatar,
              rating: 5.0,
              activitiesHosted: 1,
            },
            description: localMatch.description,
            requirements: ["Athletic wear", "Water bottle", "Arrive 10 minutes early"],
            included: ["Group session", "Organizer guidance", "Community check-in"],
            attendees: [{ name: localMatch.organizer?.name || "Host" }],
          });
        }
      } catch {}

      // 3. Query real Supabase public.events by UUID
      if (/^[0-9a-f]{8}-/i.test(id)) {
        try {
          const { data: ev, error } = await supabase
            .from("events")
            .select("*")
            .eq("id", id)
            .maybeSingle();

          if (!error && ev) {
            let hostName = ev.organizer || "OutGo Host";
            let hostAvatar: string | undefined;
            if (ev.created_by) {
              const { data: hostProfile } = await supabase
                .from("profiles")
                .select("name, avatar_url")
                .eq("id", ev.created_by)
                .maybeSingle();
              if (hostProfile?.name) hostName = hostProfile.name;
              if (hostProfile?.avatar_url) hostAvatar = hostProfile.avatar_url;
            }

            setActivity({
              id: ev.id,
              title: ev.title,
              category: ev.category || "Fitness",
              image: ev.image_url || categoryDefaultImg(ev.category),
              location: ev.location || "Local Venue",
              address: ev.location || "Local Venue",
              date: ev.date || "Upcoming",
              time: ev.time || "TBD",
              duration: "1 hour",
              participants: Number(ev.registered) || 1,
              maxParticipants: Number(ev.capacity) || 25,
              price: Number(ev.price) || 0,
              organizer: {
                id: ev.created_by,
                name: hostName,
                avatar: hostAvatar,
                rating: 5.0,
                activitiesHosted: 1,
              },
              description: ev.description || "Community-led activity on OutGo.",
              requirements: ["Athletic attire", "Water bottle", "Good energy"],
              included: ["Organized meetup", "Group check-in"],
              attendees: [{ name: hostName }],
              isDbEvent: true,
            });
          }
        } catch {}
      }

      setIsLoading(false);
    };

    loadActivity();
  }, [id]);

  const handleOpenJoinDialog = () => {
    requireCompleteProfile("RSVP & join activities", () => {
      if (activity && activity.price > 0) {
        setShowCheckoutModal(true);
      } else {
        setShowJoinDialog(true);
      }
    });
  };

  const handleOpenMessageDialog = () => {
    requireCompleteProfile("message activity hosts", () => {
      setShowMessageDialog(true);
    });
  };

  const completeActivityRegistration = async (paymentInfo?: {
    reference: string;
    grossAmount: number;
    feePercent: number;
    platformFeeAmount: number;
    netPayout: number;
    currency: "NGN" | "USD";
    gateway: "paystack_test" | "outgo_sandbox";
  }) => {
    if (!activity) return;
    setIsJoining(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      // Update Supabase user_events & registered count when activity is a DB event UUID
      if (user && activity.isDbEvent) {
        try {
          await supabase.from("user_events").insert({
            user_id: user.id,
            event_id: activity.id,
          });
          await supabase.rpc("increment_event_registered", { row_id: activity.id });
        } catch {}
      }

      // Save joined activity locally for instant My Activities display
      try {
        const joinedKey = "outgo_user_joined_activities";
        const existing = JSON.parse(localStorage.getItem(joinedKey) || "[]");
        if (!existing.some((item: any) => item.id === activity.id)) {
          localStorage.setItem(
            joinedKey,
            JSON.stringify([
              {
                id: activity.id,
                title: activity.title,
                category: activity.category,
                image: activity.image,
                location: activity.location,
                date: activity.date,
                time: activity.time,
                status: "upcoming",
                organizer: activity.organizer.name,
                price: activity.price,
              },
              ...existing,
            ])
          );
        }
      } catch {}

      // Deliver detailed interaction + payment log directly to Activity Creator & Admin
      await recordInteractionAndTransaction({
        scope: "activity",
        targetId: activity.id,
        targetTitle: activity.title,
        interactionType: paymentInfo ? "paid_booking" : "rsvp",
        ownerUserId: activity.organizer.id,
        ownerName: activity.organizer.name,
        details: paymentInfo
          ? `Paid ticket booking (${formatMoney(paymentInfo.grossAmount, paymentInfo.currency)}, ref ${paymentInfo.reference})`
          : `Confirmed free RSVP for "${activity.title}"`,
        payment: paymentInfo,
      });

      setHasJoined(true);
      setShowJoinDialog(false);
      toast.success(
        paymentInfo
          ? "Payment successful & spot confirmed!"
          : "Spot confirmed! See you there."
      );
      navigate(`/activity/${id}/confirmed`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to join activity.");
    } finally {
      setIsJoining(false);
    }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success("Link copied to clipboard!");
  };

  const handleSendMessage = async () => {
    const trimmed = message.trim();
    if (!trimmed || !activity) return;

    const safety = moderateContent(trimmed);
    if (!safety.allowed) {
      await logSafetyFlag({
        context: `Message Host (${activity.title})`,
        content: trimmed,
        category: safety.category || "Blocked Content",
        targetType: "message",
        targetId: activity.organizer.id || activity.id,
      });
      toast.error("Message blocked for safety", { description: safety.reason });
      return;
    }

    const now = new Date();
    setMessages((prev) => [
      ...prev,
      {
        text: trimmed,
        fromMe: true,
        time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
    setMessage("");

    // Send direct message & interaction notification to host if real UUID
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user && activity.organizer.id && activity.organizer.id !== user.id) {
        await supabase.from("messages").insert({
          sender_id: user.id,
          receiver_id: activity.organizer.id,
          message: `[Re: ${activity.title}] ${trimmed}`,
          read: false,
        });
      }
      await recordInteractionAndTransaction({
        scope: "activity",
        targetId: activity.id,
        targetTitle: activity.title,
        interactionType: "inquiry",
        ownerUserId: activity.organizer.id,
        ownerName: activity.organizer.name,
        details: `Inquiry sent: "${trimmed.slice(0, 120)}"`,
      });
      toast.success(`Message delivered to ${activity.organizer.name}`);
    } catch {}
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="container-app py-24 text-center">
          <RefreshCw className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Loading activity details...</p>
        </div>
      </Layout>
    );
  }

  if (!activity) {
    return (
      <Layout>
        <div className="container-app py-20 text-center">
          <h1 className="text-2xl font-bold mb-4">Activity not found</h1>
          <Link to="/discover">
            <Button>Browse Activities</Button>
          </Link>
        </div>
      </Layout>
    );
  }

  const spotsLeft = Math.max(0, activity.maxParticipants - activity.participants);
  const isPaid = activity.price > 0;
  const isHost = Boolean(
    currentUserId && activity.organizer.id && currentUserId === activity.organizer.id
  );

  return (
    <Layout>
      {/* Hero Image */}
      <section className="relative h-[45vh] min-h-[340px]">
        <img src={activity.image} alt={activity.title} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
        <div className="absolute top-4 left-4 right-4 flex justify-between items-start">
          <Link
            to="/discover"
            className="flex items-center gap-2 bg-background/85 backdrop-blur-sm text-foreground px-3.5 py-2 rounded-full hover:bg-background transition-colors text-sm font-medium"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="icon"
              className="rounded-full bg-background/85 backdrop-blur-sm"
              onClick={handleShare}
              title="Share link"
            >
              <Share2 className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              className={`rounded-full bg-background/85 backdrop-blur-sm ${isLiked ? "text-red-500" : ""}`}
              onClick={() => setIsLiked(!isLiked)}
              title="Save"
            >
              <Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              className="rounded-full bg-background/85 backdrop-blur-sm hover:text-destructive"
              onClick={() => setShowReportModal(true)}
              title="Report activity or host"
            >
              <Flag className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="absolute bottom-6 left-4 right-4">
          <div className="container-app">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge className="bg-primary text-primary-foreground">{activity.category}</Badge>
              <Badge variant="secondary" className="bg-white/15 text-white border-white/20 backdrop-blur-sm">
                {isPaid ? formatMoney(activity.price, feeConfig.currency) : "Free"}
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-2">
              {activity.title}
            </h1>
            <div className="flex items-center gap-2 text-slate-200 text-sm">
              <MapPin className="h-4 w-4 shrink-0" />
              <span>{activity.location}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Content */}
      <section className="py-8">
        <div className="container-app">
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4"
              >
                {[
                  { icon: Calendar, label: "Date", value: activity.date },
                  { icon: Clock, label: "Time", value: formatTimeDisplay(activity.time) },
                  { icon: Users, label: "Spots Left", value: `${spotsLeft} of ${activity.maxParticipants}` },
                  { icon: Clock, label: "Duration", value: activity.duration },
                ].map((item) => (
                  <div key={item.label} className="card-elevated p-4 text-center border border-border/70">
                    <item.icon className="h-5 w-5 text-primary mx-auto mb-1.5" />
                    <p className="text-xs text-muted-foreground">{item.label}</p>
                    <p className="font-semibold text-sm mt-0.5 truncate">{item.value}</p>
                  </div>
                ))}
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="card-elevated p-6 border border-border/70"
              >
                <h2 className="text-xl font-semibold mb-3">About This Activity</h2>
                <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                  {activity.description}
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="card-elevated p-6 border border-border/70"
              >
                <h2 className="text-xl font-semibold mb-4">What's Included</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {activity.included.map((item) => (
                    <div key={item} className="flex items-center gap-3 text-sm">
                      <CheckCircle className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="card-elevated p-6 border border-border/70"
              >
                <h2 className="text-xl font-semibold mb-4">What to Bring</h2>
                <ul className="space-y-2">
                  {activity.requirements.map((req) => (
                    <li key={req} className="flex items-center gap-3 text-sm text-muted-foreground">
                      <ChevronRight className="h-4 w-4 text-primary flex-shrink-0" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            </div>

            {/* Sidebar */}
            <div className="lg:col-span-1">
              <motion.div
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                className="card-elevated p-6 lg:sticky lg:top-24 space-y-6 border border-border/80"
              >
                <div>
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mb-3">
                    Hosted by
                  </h3>
                  <div className="flex items-center gap-3.5">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={activity.organizer.avatar} />
                      <AvatarFallback className="bg-primary text-primary-foreground font-semibold">
                        {activity.organizer.name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{activity.organizer.name}</p>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                        <span>{activity.organizer.rating}</span>
                        <span>•</span>
                        <span>{activity.organizer.activitiesHosted} hosted</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-2"
                      onClick={handleOpenMessageDialog}
                    >
                      <MessageCircle className="h-4 w-4" /> Message Host
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => setShowReportModal(true)}
                      title="Report activity or host"
                    >
                      <Flag className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <Separator />

                <div>
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mb-2">
                    Location
                  </h3>
                  <p className="text-sm flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span>{activity.address}</span>
                  </p>
                </div>

                <Separator />

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Spots available</span>
                    <span className="font-semibold text-primary">{spotsLeft} left</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Entry fee</span>
                    <span className="font-bold text-base">
                      {isPaid ? formatMoney(activity.price, feeConfig.currency) : "Free"}
                    </span>
                  </div>
                  {isHost ? (
                    <div className="space-y-2.5">
                      <div className="rounded-xl bg-primary/5 border border-primary/20 p-3.5 text-xs text-foreground">
                        <p className="font-semibold text-primary">You're hosting this activity</p>
                        <p className="text-muted-foreground mt-1 leading-relaxed">
                          Organizers manage guests directly rather than purchasing tickets for their own event.
                        </p>
                      </div>
                      <Button asChild size="lg" className="w-full">
                        <Link to="/my-activities?tab=created">Manage Attendees &amp; Payouts</Link>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full gap-2"
                        onClick={handleShare}
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        Copy Event Link
                      </Button>
                    </div>
                  ) : (
                    <>
                      <Button
                        size="lg"
                        className="w-full gap-2"
                        onClick={handleOpenJoinDialog}
                        disabled={spotsLeft === 0 || hasJoined}
                      >
                        {hasJoined ? (
                          "Already Registered"
                        ) : spotsLeft === 0 ? (
                          "Activity Full"
                        ) : isPaid ? (
                          <>
                            <CreditCard className="h-4 w-4" />
                            Pay &amp; Join ({formatMoney(activity.price, feeConfig.currency)})
                          </>
                        ) : (
                          "Join This Activity"
                        )}
                      </Button>
                      <p className="text-xs text-center text-muted-foreground">
                        {isPaid
                          ? "Secured via OutGo Test Payment Gateway"
                          : "Free to join • Instant confirmation"}
                      </p>
                    </>
                  )}
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Free RSVP Dialog */}
      <Dialog open={showJoinDialog} onOpenChange={setShowJoinDialog}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Join Activity</DialogTitle>
            <DialogDescription>
              Confirm your free spot for "{activity.title}" on {activity.date} at {formatTimeDisplay(activity.time)}.
            </DialogDescription>
          </DialogHeader>
          <div className="py-3">
            <div className="bg-muted/50 rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Location</span>
                <span className="font-medium">{activity.location}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Host</span>
                <span className="font-medium">{activity.organizer.name}</span>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowJoinDialog(false)} disabled={isJoining}>
              Cancel
            </Button>
            <Button onClick={() => completeActivityRegistration()} disabled={isJoining}>
              {isJoining ? "Joining..." : "Confirm & Join"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Paid Activity Checkout Modal */}
      <PaymentCheckoutModal
        open={showCheckoutModal}
        onOpenChange={setShowCheckoutModal}
        itemTitle={activity.title}
        itemSubtitle={`${activity.date} • ${formatTimeDisplay(activity.time)}`}
        kind="activity_ticket"
        grossAmount={activity.price}
        recipientName={activity.organizer.name}
        onSuccess={async (payment) => {
          await completeActivityRegistration(payment);
        }}
      />

      {/* Message Host Dialog */}
      <Dialog open={showMessageDialog} onOpenChange={setShowMessageDialog}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-lg p-0 gap-0 overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between p-4 pr-12 border-b border-border">
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10">
                <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                  {activity.organizer.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-semibold text-sm">{activity.organizer.name}</p>
                <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                  {activity.title}
                </p>
              </div>
            </div>
          </div>

          <div className="h-72 overflow-y-auto p-4 space-y-3 bg-muted/20">
            {messages.length === 0 && (
              <div className="text-center text-muted-foreground text-sm py-12">
                <MessageCircle className="h-10 w-10 mx-auto mb-3 text-muted-foreground/50" />
                <p>Ask {activity.organizer.name} about meeting spots, gear, or schedule.</p>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.fromMe ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${
                    msg.fromMe
                      ? "bg-primary text-primary-foreground rounded-br-md"
                      : "bg-muted rounded-bl-md"
                  }`}
                >
                  <p className="text-sm">{msg.text}</p>
                  <p
                    className={`text-[10px] mt-1 ${
                      msg.fromMe ? "text-primary-foreground/60" : "text-muted-foreground"
                    }`}
                  >
                    {msg.time}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 border-t border-border flex gap-2">
            <Textarea
              placeholder="Type your question to the host..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="min-h-[44px] max-h-24 resize-none"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
            />
            <Button size="icon" onClick={handleSendMessage} disabled={!message.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Report Modal */}
      <ReportModal
        open={showReportModal}
        onOpenChange={setShowReportModal}
        targetType="activity"
        targetId={activity.id}
        targetName={activity.title}
        targetUserId={activity.organizer.id}
        context="Activity Details Page"
      />
    </Layout>
  );
};

export default ActivityDetail;
