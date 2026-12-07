import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { MapPin, Clock, Zap, Star, MessageCircle, UserPlus, Check, RefreshCw, ArrowUpRight } from "lucide-react";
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
import PartnerChatDialog from "@/components/dialogs/PartnerChatDialog";

interface PartnerCardProps {
  id: string;
  name: string;
  avatar: string | null;
  age?: number | null;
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
  relationshipStatus?: "sent" | "incoming" | "accepted" | null;
  relationshipRequestId?: string;
  onRelationshipChanged?: () => void;
}

const PartnerCard = ({
  id,
  name,
  avatar,
  age,
  distance,
  location,
  activityType,
  preferredTime,
  pace,
  bio,
  interests,
  rating,
  completedPairings,
  isOnline,
  relationshipStatus = null,
  relationshipRequestId,
  onRelationshipChanged,
}: PartnerCardProps) => {
  const [showRequestDialog, setShowRequestDialog] = useState(false);
  const [showChatDialog, setShowChatDialog] = useState(false);
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [status, setStatus] = useState<"sent" | "incoming" | "accepted" | null>(
    relationshipStatus
  );

  useEffect(() => {
    setStatus(relationshipStatus);
  }, [relationshipStatus]);

  const handleOpenRequest = () => {
    requireCompleteProfile("request an activity partner", () => {
      setShowRequestDialog(true);
    });
  };

  const handleOpenChat = () => {
    requireCompleteProfile(`chat with ${name}`, () => {
      setShowChatDialog(true);
    });
  };

  const handleAcceptIncoming = async () => {
    requireCompleteProfile(`accept ${name}'s pairing invite`, async () => {
      if (!relationshipRequestId) return;
      setIsSending(true);
      try {
        const { error } = await supabase
          .from("pairing_requests")
          .update({ status: "accepted" })
          .eq("id", relationshipRequestId);

        if (error) throw error;

        const {
          data: { user },
        } = await supabase.auth.getUser();
        const myName =
          user?.user_metadata?.full_name ||
          user?.user_metadata?.name ||
          "Your partner";

        try {
          await supabase.from("notifications").insert({
            user_id: id,
            type: "pairing",
            title: "Pairing Request Accepted! 🎉",
            message: `${myName} accepted your pairing request. You are now connected!`,
            link: "/my-pairings",
          });
        } catch {}

        setStatus("accepted");
        toast.success(`You are now paired with ${name}!`, {
          description: "You can now message each other and schedule workout sessions.",
        });
        if (onRelationshipChanged) onRelationshipChanged();
      } catch (err: any) {
        toast.error(err?.message || "Failed to accept invite.");
      } finally {
        setIsSending(false);
      }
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

      if (!user) {
        toast.error("Please sign in to send a pairing request.");
        setIsSending(false);
        return;
      }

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
            name: meta.full_name || meta.name || cached?.name || user.email?.split("@")[0] || "OutGo Member",
            email: user.email,
            location: meta.location || cached?.location || "",
            bio: meta.bio || cached?.bio || "",
            interests: meta.interests || cached?.interests || [],
          });
        }
      } catch (profileEnsureErr) {
        console.warn("Profile ensure check warning:", profileEnsureErr);
      }

      // Check existing relationship in either direction to prevent duplicate invites
      const { data: existingReq } = await supabase
        .from("pairing_requests")
        .select("id, status, sender_id")
        .or(`and(sender_id.eq.${user.id},receiver_id.eq.${id}),and(sender_id.eq.${id},receiver_id.eq.${user.id})`)
        .in("status", ["pending", "accepted"])
        .maybeSingle();

      if (existingReq) {
        const resolved =
          existingReq.status === "accepted"
            ? "accepted"
            : existingReq.sender_id === user.id
              ? "sent"
              : "incoming";
        setStatus(resolved);
        setShowRequestDialog(false);
        toast.info(
          resolved === "incoming"
            ? `${name} has already sent you a pairing invite! Click "Accept Invite" to connect.`
            : `You already have a ${existingReq.status} pairing with ${name}.`
        );
        if (onRelationshipChanged) onRelationshipChanged();
        setIsSending(false);
        return;
      }

      const { error: insertErr } = await supabase.from("pairing_requests").insert({
        sender_id: user.id,
        receiver_id: id,
        message: trimmedMessage,
        status: "pending",
      });

      if (insertErr) {
        throw new Error(insertErr.message || "Could not send pairing request.");
      }

      setStatus("sent");
      setShowRequestDialog(false);
      setMessage("");
      toast.success(`Pairing request sent to ${name}!`, {
        description: `${name} has been notified and can accept in My Pairings.`,
      });
      if (onRelationshipChanged) onRelationshipChanged();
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
        className="card-elevated p-6 relative overflow-hidden group flex flex-col h-full justify-between"
      >
        <div>
          {/* Top Status Row */}
          <div className="flex items-center justify-between mb-4">
            <Badge variant="outline" className="text-[11px] bg-primary/5 text-primary border-primary/20">
              Verified Member
            </Badge>
            <div className="flex items-center gap-2">
              {isOnline && (
                <div className="flex items-center gap-1.5">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Active</span>
                </div>
              )}
              <Link
                to={`/partner/${id}`}
                className="text-xs text-muted-foreground hover:text-primary inline-flex items-center gap-0.5 font-medium"
                title={`View ${name}'s full profile`}
              >
                Profile
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Avatar & Basic Info */}
          <Link to={`/partner/${id}`} className="flex items-start gap-4 mb-4 group/profile">
            <div className="relative shrink-0">
              {avatar ? (
                <img
                  src={avatar}
                  alt={name}
                  className="w-16 h-16 rounded-2xl object-cover ring-2 ring-border"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-primary-foreground text-xl font-bold shadow-sm">
                  {name.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-lg truncate group-hover/profile:text-primary transition-colors">
                {name}
              </h3>
              <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                {age ? (
                  <>
                    <span>{age} yrs</span>
                    <span>•</span>
                  </>
                ) : null}
                <div className="flex items-center gap-1 min-w-0">
                  <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span className="truncate">{distance}</span>
                </div>
              </div>
              <div className="flex items-center gap-1 mt-1">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span className="text-sm font-medium">{rating.toFixed(1)}</span>
                <span className="text-xs text-muted-foreground">
                  ({completedPairings} pairing{completedPairings === 1 ? "" : "s"})
                </span>
              </div>
            </div>
          </Link>

          {/* Activity Info */}
          <div className="flex flex-wrap gap-2 mb-4">
            <Badge variant="outline" className="bg-primary/5 border-primary/20 text-primary">
              {activityType}
            </Badge>
            <Badge variant="outline" className={paceColorClass}>
              <Zap className="h-3 w-3 mr-1" />
              {pace}
            </Badge>
            <Badge variant="outline" className="bg-muted/60 border-border text-foreground/80">
              <Clock className="h-3 w-3 mr-1 text-primary" />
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
                className="text-xs px-2.5 py-1 bg-muted rounded-full text-muted-foreground"
              >
                {interest}
              </span>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2 border-t border-border/60">
          {status === "accepted" ? (
            <Button
              variant="outline"
              className="flex-1 text-primary border-primary/30 bg-primary/5"
              onClick={handleOpenChat}
            >
              <Check className="h-4 w-4 mr-2" />
              Paired • Message
            </Button>
          ) : status === "incoming" ? (
            <Button className="flex-1 gap-2" onClick={handleAcceptIncoming} disabled={isSending}>
              <Check className="h-4 w-4" />
              {isSending ? "Accepting..." : "Accept Invite"}
            </Button>
          ) : status === "sent" ? (
            <Button variant="outline" className="flex-1 text-muted-foreground" disabled>
              <Check className="h-4 w-4 mr-2" />
              Request Sent
            </Button>
          ) : (
            <Button className="flex-1" onClick={handleOpenRequest}>
              <UserPlus className="h-4 w-4 mr-2" />
              Request Pairing
            </Button>
          )}
          <Button
            variant="outline"
            size="icon"
            onClick={handleOpenChat}
            title={`Message ${name}`}
            aria-label={`Message ${name}`}
          >
            <MessageCircle className="h-4 w-4" />
          </Button>
        </div>
      </motion.div>

      {/* Request Pairing Dialog */}
      <Dialog open={showRequestDialog} onOpenChange={setShowRequestDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Send Pairing Request to {name}</DialogTitle>
            <DialogDescription>
              Introduce yourself and let {name} know when you'd like to meet up or work out together.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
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
              placeholder={`Hi ${name}! I saw we're both in ${location || "the same area"} and would love to be workout partners...`}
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

      {/* Direct Chat Dialog */}
      <PartnerChatDialog
        open={showChatDialog}
        onOpenChange={setShowChatDialog}
        partner={{
          id,
          name,
          avatarUrl: avatar,
          activityType,
          location: location || distance,
        }}
      />
    </>
  );
};

export default PartnerCard;
