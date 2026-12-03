import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { MapPin, Clock, Zap, Star, MessageCircle, UserPlus, Check, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { requireCompleteProfile, getCachedUserProfile } from "@/utils/profileValidation";

interface PartnerCardProps {
  id: string;
  name: string;
  avatar: string | null;
  age: number;
  distance: string;
  activityType: string;
  preferredTime: string;
  pace: string;
  bio: string;
  interests: string[];
  rating: number;
  completedPairings: number;
  isOnline: boolean;
  isRealUser?: boolean;
  initialRequestStatus?: "pending" | "accepted" | null;
}

const isUuid = (val: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

const PartnerCard = ({
  id,
  name,
  avatar,
  age,
  distance,
  activityType,
  preferredTime,
  pace,
  bio,
  interests,
  rating,
  completedPairings,
  isOnline,
  isRealUser,
  initialRequestStatus = null,
}: PartnerCardProps) => {
  const [showRequestDialog, setShowRequestDialog] = useState(false);
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [requestStatus, setRequestStatus] = useState<"pending" | "accepted" | null>(
    initialRequestStatus
  );

  useEffect(() => {
    if (initialRequestStatus) {
      setRequestStatus(initialRequestStatus);
      return;
    }
    try {
      const sent = JSON.parse(localStorage.getItem("outgo_user_pairings_sent") || "[]");
      if (sent.some((item: any) => item.partnerId === id || item.name === name)) {
        setRequestStatus("pending");
      }
    } catch {}
  }, [id, name, initialRequestStatus]);

  const handleOpenRequest = () => {
    requireCompleteProfile("request an activity partner", () => {
      setShowRequestDialog(true);
    });
  };

  const handleOpenMessage = () => {
    requireCompleteProfile("message an activity partner", () => {
      setShowRequestDialog(true);
    });
  };

  const handleSendRequest = async () => {
    const trimmedMessage =
      message.trim() ||
      `Hi ${name}! I saw your profile on OutGo and would love to pair up for ${activityType.toLowerCase()}.`;

    setIsSending(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && isUuid(id)) {
        if (user.id === id) {
          toast.error("You cannot send a pairing request to yourself.");
          setIsSending(false);
          return;
        }

        // Ensure sender has a row in public.profiles so foreign key constraint succeeds
        const cached = getCachedUserProfile(user.id);
        const meta = user.user_metadata || {};
        try {
          const { data: existingSelf } = await supabase
            .from("profiles")
            .select("id")
            .eq("id", user.id)
            .maybeSingle();

          if (!existingSelf) {
            await supabase.from("profiles").insert({
              id: user.id,
              name: meta.full_name || meta.name || cached?.name || user.email?.split("@")[0] || "OutGo User",
              email: user.email,
              location: meta.location || cached?.location || "",
              bio: meta.bio || cached?.bio || "",
              interests: meta.interests || cached?.interests || [],
            });
          }
        } catch (profileEnsureErr) {
          console.warn("Profile ensure check warning:", profileEnsureErr);
        }

        // Prevent duplicate pending requests
        const { data: existingReq } = await supabase
          .from("pairing_requests")
          .select("id, status")
          .eq("sender_id", user.id)
          .eq("receiver_id", id)
          .in("status", ["pending", "accepted"])
          .maybeSingle();

        if (existingReq) {
          setRequestStatus(existingReq.status === "accepted" ? "accepted" : "pending");
          setShowRequestDialog(false);
          toast.info(`You already have a ${existingReq.status} pairing with ${name}.`);
          setIsSending(false);
          return;
        }

        // Insert real pairing request into Supabase (trigger automatically notifies receiver)
        const { error: insertErr } = await supabase.from("pairing_requests").insert({
          sender_id: user.id,
          receiver_id: id,
          message: trimmedMessage,
          status: "pending",
        });

        if (insertErr) {
          throw new Error(insertErr.message || "Could not send pairing request.");
        }
      } else {
        // Community fallback card persistence
        const newRequest = {
          id: `req-${Date.now()}`,
          partnerId: id,
          name,
          age,
          distance,
          activityType,
          pace,
          preferredTime,
          message: trimmedMessage,
          sentAt: "Just now",
          rating,
        };
        const existing = JSON.parse(localStorage.getItem("outgo_user_pairings_sent") || "[]");
        localStorage.setItem("outgo_user_pairings_sent", JSON.stringify([newRequest, ...existing]));
      }

      setRequestStatus("pending");
      setShowRequestDialog(false);
      setMessage("");
      toast.success(`Pairing request sent to ${name}!`, {
        description: `${name} will receive your request in their My Pairings inbox.`,
      });
    } catch (err: any) {
      toast.error(err?.message || "Failed to send pairing request. Please try again.");
    } finally {
      setIsSending(false);
    }
  };

  const paceColors: Record<string, string> = {
    leisurely: "bg-secondary/10 text-secondary border-secondary/20",
    moderate: "bg-accent/20 text-accent-foreground border-accent/30",
    fast: "bg-destructive/10 text-destructive border-destructive/20",
  };
  const paceColorClass = paceColors[pace.toLowerCase()] || paceColors.moderate;

  return (
    <>
      <motion.div
        whileHover={{ y: -4 }}
        className="card-elevated p-6 relative overflow-hidden group"
      >
        {/* Online Indicator & Verified Member Badge */}
        <div className="absolute top-4 right-4 flex items-center gap-2">
          {isRealUser && (
            <span className="text-[10px] font-semibold bg-primary/10 text-primary px-2 py-0.5 rounded-full border border-primary/20">
              Member
            </span>
          )}
          {isOnline && (
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-secondary"></span>
              </span>
              <span className="text-xs text-secondary font-medium">Online</span>
            </div>
          )}
        </div>

        {/* Avatar & Basic Info */}
        <div className="flex items-start gap-4 mb-4 pr-16">
          <div className="relative shrink-0">
            {avatar ? (
              <img
                src={avatar}
                alt={name}
                className="w-16 h-16 rounded-2xl object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-primary-foreground text-xl font-bold">
                {name.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-lg truncate">{name}</h3>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>{age} years old</span>
              <span>•</span>
              <div className="flex items-center gap-1 min-w-0">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{distance}</span>
              </div>
            </div>
            <div className="flex items-center gap-1 mt-1">
              <Star className="h-4 w-4 fill-accent text-accent" />
              <span className="text-sm font-medium">{rating}</span>
              <span className="text-sm text-muted-foreground">
                ({completedPairings} pairings)
              </span>
            </div>
          </div>
        </div>

        {/* Activity Info */}
        <div className="flex flex-wrap gap-2 mb-4">
          <Badge variant="outline" className="bg-primary/5 border-primary/20 text-primary">
            {activityType}
          </Badge>
          <Badge variant="outline" className={paceColorClass}>
            <Zap className="h-3 w-3 mr-1" />
            {pace}
          </Badge>
          <Badge variant="outline" className="bg-secondary/10 border-secondary/20 text-secondary-foreground">
            <Clock className="h-3 w-3 mr-1" />
            {preferredTime}
          </Badge>
        </div>

        {/* Bio */}
        <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{bio}</p>

        {/* Interests */}
        <div className="flex flex-wrap gap-1.5 mb-6">
          {interests.map((interest) => (
            <span
              key={interest}
              className="text-xs px-2 py-1 bg-muted rounded-full text-muted-foreground"
            >
              {interest}
            </span>
          ))}
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          {requestStatus === "accepted" ? (
            <Button variant="outline" className="flex-1 text-primary border-primary/30" disabled>
              <Check className="h-4 w-4 mr-2" />
              Paired
            </Button>
          ) : requestStatus === "pending" ? (
            <Button variant="outline" className="flex-1 text-secondary" disabled>
              <Check className="h-4 w-4 mr-2" />
              Request Sent
            </Button>
          ) : (
            <Button className="flex-1" onClick={handleOpenRequest}>
              <UserPlus className="h-4 w-4 mr-2" />
              Request Pairing
            </Button>
          )}
          <Button variant="outline" size="icon" onClick={handleOpenMessage} title={`Message ${name}`}>
            <MessageCircle className="h-4 w-4" />
          </Button>
        </div>
      </motion.div>

      {/* Request Dialog */}
      <Dialog open={showRequestDialog} onOpenChange={setShowRequestDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Send Pairing Request to {name}</DialogTitle>
            <DialogDescription>
              Include a personal message to introduce yourself and explain why you'd make a great activity partner.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="flex items-center gap-4 p-4 bg-muted rounded-xl">
              {avatar ? (
                <img src={avatar} alt={name} className="w-12 h-12 rounded-xl object-cover" />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-primary-foreground font-bold">
                  {name.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <p className="font-medium">{name}</p>
                <p className="text-sm text-muted-foreground">
                  {activityType} • {pace} pace • {preferredTime}
                </p>
              </div>
            </div>
            <Textarea
              placeholder="Hi! I noticed we both enjoy staying active. I'd love to be your workout buddy..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
            />
            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setShowRequestDialog(false)}
                disabled={isSending}
              >
                Cancel
              </Button>
              <Button className="flex-1 gap-2" onClick={handleSendRequest} disabled={isSending}>
                {isSending ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  "Send Request"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default PartnerCard;
