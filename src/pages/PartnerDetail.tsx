import { useState, useEffect, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  MapPin,
  Star,
  UserPlus,
  MessageCircle,
  Clock,
  Zap,
  Check,
  RefreshCw,
} from "lucide-react";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { requireCompleteProfile } from "@/utils/profileValidation";
import { moderateContent, logSafetyFlag } from "@/utils/moderation";
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
import PartnerChatDialog from "@/components/dialogs/PartnerChatDialog";
import ReportModal from "@/components/modals/ReportModal";
import { toast } from "sonner";
import { Flag } from "lucide-react";

const PartnerDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [partner, setPartner] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [relStatus, setRelStatus] = useState<"sent" | "incoming" | "accepted" | null>(null);
  const [relId, setRelId] = useState<string | null>(null);
  const [showRequestDialog, setShowRequestDialog] = useState(false);
  const [showChatDialog, setShowChatDialog] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const { unreadBySender } = useUnreadMessages();

  const loadPartner = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && user.id === id) {
        navigate("/profile", { replace: true });
        return;
      }

      const { data: row, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (!error && row) {
        setPartner(row);
      } else {
        setPartner(null);
      }

      if (user && row) {
        const { data: reqRow } = await supabase
          .from("pairing_requests")
          .select("id, status, sender_id")
          .or(`and(sender_id.eq.${user.id},receiver_id.eq.${row.id}),and(sender_id.eq.${row.id},receiver_id.eq.${user.id})`)
          .in("status", ["pending", "accepted"])
          .maybeSingle();

        if (reqRow) {
          setRelId(reqRow.id);
          setRelStatus(
            reqRow.status === "accepted"
              ? "accepted"
              : reqRow.sender_id === user.id
                ? "sent"
                : "incoming"
          );
        } else {
          setRelId(null);
          setRelStatus(null);
        }
      }
    } catch (err) {
      console.warn("PartnerDetail load error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    loadPartner();
  }, [loadPartner]);

  const handleRequestAction = () => {
    requireCompleteProfile(`connect with ${partner?.name}`, async () => {
      if (relStatus === "incoming" && relId) {
        setIsSending(true);
        try {
          const { error } = await supabase
            .from("pairing_requests")
            .update({ status: "accepted" })
            .eq("id", relId);
          if (error) throw error;
          toast.success(`You are now paired with ${partner.name}!`);
          await loadPartner();
        } catch (err: any) {
          toast.error(err?.message || "Failed to accept invite.");
        } finally {
          setIsSending(false);
        }
      } else {
        setShowRequestDialog(true);
      }
    });
  };

  const handleSendRequest = async () => {
    if (!partner) return;
    const finalMsg =
      message.trim() ||
      `Hi ${partner.name}! I'd love to pair up with you on OutGo for activities near ${partner.location || "our city"}.`;

    const check = moderateContent(finalMsg);
    if (!check.allowed) {
      await logSafetyFlag({
        context: `Partner Request to ${partner.name}`,
        content: finalMsg,
        category: check.category || "Blocked Content",
        targetType: "message",
        targetId: partner.id,
      });
      toast.error("Message blocked for safety", { description: check.reason });
      return;
    }

    setIsSending(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please sign in first.");
        return;
      }

      const { error } = await supabase.from("pairing_requests").insert({
        sender_id: user.id,
        receiver_id: partner.id,
        message: finalMsg,
        status: "pending",
      });

      if (error) throw error;

      // Mirror initial invite message into public.messages so full chat history appears from message #1
      try {
        await supabase.from("messages").insert({
          sender_id: user.id,
          receiver_id: partner.id,
          message: finalMsg,
          read: false,
        });
      } catch {}

      setShowRequestDialog(false);
      setMessage("");
      toast.success(`Pairing request sent to ${partner.name}!`);
      await loadPartner();
    } catch (err: any) {
      toast.error(err?.message || "Failed to send request.");
    } finally {
      setIsSending(false);
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="container-app py-24 text-center">
          <RefreshCw className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">Loading member profile...</p>
        </div>
      </Layout>
    );
  }

  if (!partner) {
    return (
      <Layout>
        <div className="container-app py-24 text-center">
          <h1 className="text-2xl font-bold mb-3">Member not found</h1>
          <p className="text-muted-foreground mb-6">
            This profile may not exist or has been removed.
          </p>
          <Link to="/find-partner">
            <Button>Back to Find Partner</Button>
          </Link>
        </div>
      </Layout>
    );
  }

  const displayName = partner.name || "OutGo Member";
  const interests =
    Array.isArray(partner.interests) && partner.interests.length > 0
      ? partner.interests
      : ["Active Lifestyle"];
  const activityType = partner.activity_type || "Walking & Jogging";
  const pace = partner.pace || "Moderate";
  const preferredTime = partner.preferred_time || "Flexible";

  return (
    <Layout>
      <section className="bg-muted/30 pt-24 pb-12 border-b border-border">
        <div className="container-app">
          <Link
            to="/find-partner"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to partners
          </Link>

          <div className="flex flex-col md:flex-row items-center md:items-start gap-8">
            {partner.avatar_url ? (
              <img
                src={partner.avatar_url}
                alt={displayName}
                className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl object-cover border-4 border-background shadow-lg"
              />
            ) : (
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-gradient-to-br from-primary to-secondary flex-shrink-0 flex items-center justify-center text-primary-foreground text-4xl font-bold shadow-lg">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="flex-1 text-center md:text-left">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h1 className="text-3xl sm:text-4xl font-bold mb-2">{displayName}</h1>
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 text-muted-foreground text-sm">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-primary" />
                      <span>{partner.location || "Location not set"}</span>
                    </div>
                    <span>•</span>
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      <span className="font-medium text-foreground">
                        {(Number(partner.rating) || 5.0).toFixed(1)}
                      </span>
                      <span>({partner.completed_pairings || 0} pairings)</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  {relStatus === "accepted" ? (
                    <Button variant="outline" className="gap-2 border-primary/30 text-primary" disabled>
                      <Check className="h-4 w-4" />
                      Paired
                    </Button>
                  ) : relStatus === "incoming" ? (
                    <Button className="gap-2" onClick={handleRequestAction} disabled={isSending}>
                      <Check className="h-4 w-4" />
                      Accept Invite
                    </Button>
                  ) : relStatus === "sent" ? (
                    <Button variant="outline" className="gap-2" disabled>
                      <Check className="h-4 w-4" />
                      Request Sent
                    </Button>
                  ) : (
                    <Button className="gap-2" onClick={handleRequestAction}>
                      <UserPlus className="h-4 w-4" />
                      Request Pairing
                    </Button>
                  )}

                  <Button
                    variant="outline"
                    className="gap-2 relative"
                    onClick={() =>
                      requireCompleteProfile(`message ${displayName}`, () => setShowChatDialog(true))
                    }
                  >
                    <MessageCircle className="h-4 w-4" />
                    Message
                    {(unreadBySender[partner.id] || 0) > 0 && (
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    className="gap-2 text-muted-foreground hover:text-destructive"
                    onClick={() => setShowReportModal(true)}
                  >
                    <Flag className="h-4 w-4" />
                    Report
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-12">
        <div className="container-app grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="card-elevated p-6 sm:p-8">
              <h2 className="text-xl font-semibold mb-3">About {displayName}</h2>
              <p className="text-muted-foreground leading-relaxed">
                {partner.bio || "Active OutGo member excited to connect for outdoor activities and workouts."}
              </p>
            </div>

            <div className="card-elevated p-6 sm:p-8">
              <h2 className="text-xl font-semibold mb-4">Workout Preferences</h2>
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-muted/40 border border-border">
                  <span className="text-xs text-muted-foreground uppercase font-semibold">Activity</span>
                  <p className="font-medium mt-1 capitalize">{activityType}</p>
                </div>
                <div className="p-4 rounded-2xl bg-muted/40 border border-border">
                  <span className="text-xs text-muted-foreground uppercase font-semibold flex items-center gap-1">
                    <Zap className="h-3.5 w-3.5 text-primary" /> Pace
                  </span>
                  <p className="font-medium mt-1 capitalize">{pace}</p>
                </div>
                <div className="p-4 rounded-2xl bg-muted/40 border border-border">
                  <span className="text-xs text-muted-foreground uppercase font-semibold flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-primary" /> Schedule
                  </span>
                  <p className="font-medium mt-1">{preferredTime}</p>
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="card-elevated p-6">
              <h3 className="font-semibold text-lg mb-4">Interests</h3>
              <div className="flex flex-wrap gap-2">
                {interests.map((interest: string) => (
                  <Badge key={interest} variant="secondary" className="px-3 py-1">
                    {interest}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <Dialog open={showRequestDialog} onOpenChange={setShowRequestDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Send Pairing Request to {displayName}</DialogTitle>
            <DialogDescription>
              Include a friendly intro message with your request.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <Textarea
              placeholder={`Hi ${displayName}! I'd love to join you for a workout or walk soon...`}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
            />
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setShowRequestDialog(false)}>
                Cancel
              </Button>
              <Button className="flex-1" onClick={handleSendRequest} disabled={isSending}>
                {isSending ? "Sending..." : "Send Request"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <PartnerChatDialog
        open={showChatDialog}
        onOpenChange={setShowChatDialog}
        partner={{
          id: partner.id,
          name: displayName,
          avatarUrl: partner.avatar_url,
          activityType,
          location: partner.location,
        }}
      />

      <ReportModal
        open={showReportModal}
        onOpenChange={setShowReportModal}
        targetType="user"
        targetId={partner.id}
        targetName={displayName}
        targetUserId={partner.id}
        context="Partner Profile Page"
      />
    </Layout>
  );
};

export default PartnerDetail;
