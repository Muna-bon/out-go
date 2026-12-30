import { useState, useEffect, useRef, useCallback, useId } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, RefreshCw, MessageCircle, Calendar, Flag, ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { moderateContent, logSafetyFlag } from "@/utils/moderation";
import { useAdminStatus } from "@/hooks/useAdminStatus";
import ReportModal from "@/components/modals/ReportModal";

interface ChatMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  message: string;
  read?: boolean;
  created_at: string;
  isIntroInvite?: boolean;
}

interface PartnerChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  partner: {
    id: string;
    name: string;
    avatarUrl?: string | null;
    activityType?: string;
    location?: string;
  } | null;
}

export const PartnerChatDialog = ({
  open,
  onOpenChange,
  partner,
}: PartnerChatDialogProps) => {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const { isSuspended } = useAdminStatus();
  const bottomRef = useRef<HTMLDivElement>(null);
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const loadMessages = useCallback(async () => {
    if (!partner?.id) return;
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      setCurrentUser(user);

      // 1. Fetch direct messages between the two users
      const { data: msgRows, error } = await supabase
        .from("messages")
        .select("*")
        .or(
          `and(sender_id.eq.${user.id},receiver_id.eq.${partner.id}),and(sender_id.eq.${partner.id},receiver_id.eq.${user.id})`
        )
        .order("created_at", { ascending: true });

      // 2. Also check pairing_requests so the initial invite message is ALWAYS visible from start to finish
      const { data: reqRows } = await supabase
        .from("pairing_requests")
        .select("id, sender_id, receiver_id, message, created_at")
        .or(
          `and(sender_id.eq.${user.id},receiver_id.eq.${partner.id}),and(sender_id.eq.${partner.id},receiver_id.eq.${user.id})`
        )
        .order("created_at", { ascending: true });

      if (error) {
        console.warn("Load messages warning:", error.message);
      }

      const directMsgs: ChatMessage[] = Array.isArray(msgRows) ? msgRows : [];
      const mergedMsgs: ChatMessage[] = [...directMsgs];

      // Include any initial pairing request message not already mirrored in messages
      if (Array.isArray(reqRows)) {
        reqRows.forEach((req: any) => {
          const inviteText = (req.message || "").trim();
          if (!inviteText) return;
          const alreadyMirrored = directMsgs.some(
            (m) => m.sender_id === req.sender_id && m.message.trim() === inviteText
          );
          if (!alreadyMirrored) {
            mergedMsgs.push({
              id: `invite-${req.id}`,
              sender_id: req.sender_id,
              receiver_id: req.receiver_id,
              message: inviteText,
              read: true,
              created_at: req.created_at,
              isIntroInvite: true,
            });
          }
        });
      }

      mergedMsgs.sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );

      setMessages(mergedMsgs);

      // Mark unread direct messages as read and notify badge trackers
      const unreadIds = directMsgs
        .filter((m) => m.receiver_id === user.id && m.sender_id === partner.id && !m.read)
        .map((m) => m.id);

      if (unreadIds.length > 0) {
        await supabase.from("messages").update({ read: true }).in("id", unreadIds);
        window.dispatchEvent(new Event("outgo-messages-read"));
      }
    } catch (err) {
      console.warn("Error fetching messages:", err);
    } finally {
      setIsLoading(false);
    }
  }, [partner?.id]);

  useEffect(() => {
    if (!open || !partner?.id) return;
    setIsLoading(true);
    loadMessages();

    const interval = setInterval(loadMessages, 4000);

    const channelName = `chat-${partner.id}-${instanceId}-${Math.random().toString(36).slice(2, 7)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        () => {
          loadMessages();
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [open, partner?.id, loadMessages, instanceId]);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, open]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = newMessage.trim();
    if (!text || !partner?.id) return;

    if (isSuspended) {
      toast.error("Messaging disabled", {
        description: "Your account is currently suspended pending admin safety review.",
      });
      return;
    }

    // Check message content against community safety filter
    const check = moderateContent(text);
    if (!check.allowed) {
      await logSafetyFlag({
        context: `Direct Chat with ${partner.name}`,
        content: text,
        category: check.category || "Blocked Content",
        targetType: "message",
        targetId: partner.id,
      });
      toast.error("Message blocked for safety", {
        description: check.reason || "This message violates OutGo community guidelines and has been flagged for review.",
        duration: 6000,
      });
      return;
    }

    if (check.flagged) {
      await logSafetyFlag({
        context: `Direct Chat with ${partner.name}`,
        content: text,
        category: check.category || "Safety Warning",
        targetType: "message",
        targetId: partner.id,
      });
    }

    setIsSending(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please sign in to send messages.");
        return;
      }

      const { data: inserted, error } = await supabase
        .from("messages")
        .insert({
          sender_id: user.id,
          receiver_id: partner.id,
          message: text,
          read: false,
        })
        .select()
        .single();

      if (error) throw error;

      setNewMessage("");
      if (inserted) {
        setMessages((prev) => [...prev, inserted]);
      } else {
        await loadMessages();
      }

      const senderName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split("@")[0] ||
        "Your partner";
      try {
        await supabase.from("notifications").insert({
          user_id: partner.id,
          type: "pairing",
          title: `New message from ${senderName}`,
          message: text.length > 80 ? `${text.slice(0, 77)}...` : text,
          link: "/my-pairings",
        });
      } catch {}
    } catch (err: any) {
      toast.error(err?.message || "Failed to send message.");
    } finally {
      setIsSending(false);
    }
  };

  if (!partner) return null;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-lg p-0 overflow-hidden gap-0 rounded-2xl">
          <DialogHeader className="p-4 pr-12 border-b border-border bg-muted/30">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {partner.avatarUrl ? (
                  <img
                    src={partner.avatarUrl}
                    alt={partner.name}
                    className="w-10 h-10 rounded-xl object-cover shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-primary-foreground font-bold shrink-0">
                    {partner.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="text-left min-w-0">
                  <DialogTitle className="text-base truncate">{partner.name}</DialogTitle>
                  <DialogDescription className="text-xs truncate">
                    {partner.activityType || "Activity Partner"}
                    {partner.location ? ` • ${partner.location}` : ""}
                  </DialogDescription>
                </div>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowReportModal(true)}
                className="text-xs text-muted-foreground hover:text-destructive gap-1 shrink-0 h-8 px-2.5"
                title={`Report ${partner.name}`}
              >
                <Flag className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Report</span>
              </Button>
            </div>
          </DialogHeader>

          {/* Messages Thread */}
          <div className="h-80 overflow-y-auto p-4 space-y-3 bg-background">
            {isLoading ? (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground gap-2">
                <RefreshCw className="h-5 w-5 animate-spin text-primary" />
                <span className="text-xs">Loading conversation...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-3">
                  <MessageCircle className="h-6 w-6" />
                </div>
                <p className="font-medium text-sm text-foreground">
                  Start chatting with {partner.name}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Say hello, discuss workout goals, or agree on a safe public meetup spot.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = currentUser && msg.sender_id === currentUser.id;
                const isSessionInvite = msg.message.startsWith("📅 Session Scheduled:");
                let timeStr = "Just now";
                try {
                  timeStr = formatDistanceToNow(new Date(msg.created_at), { addSuffix: true });
                } catch {}

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                        isSessionInvite
                          ? "bg-primary/10 border border-primary/30 text-foreground"
                          : isMine
                            ? "bg-primary text-primary-foreground rounded-br-sm"
                            : "bg-muted text-foreground rounded-bl-sm"
                      }`}
                    >
                      {msg.isIntroInvite && (
                        <div className="text-[10px] font-semibold uppercase tracking-wider opacity-75 mb-1">
                          Initial Pairing Invite
                        </div>
                      )}
                      {isSessionInvite && (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-primary mb-1">
                          <Calendar className="h-3.5 w-3.5" />
                          Session Proposal
                        </div>
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed break-words">
                        {isSessionInvite
                          ? msg.message.replace("📅 Session Scheduled:", "").trim()
                          : msg.message}
                      </p>
                    </div>
                    <span className="text-[10px] text-muted-foreground mt-1 px-1">
                      {timeStr}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Safety reminder + Message Input */}
          {isSuspended ? (
            <div className="p-3 bg-destructive/10 border-t border-destructive/20 text-xs text-destructive flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Your account is currently suspended from sending messages.</span>
            </div>
          ) : (
            <form
              onSubmit={handleSend}
              className="p-3 border-t border-border bg-muted/20 flex items-center gap-2"
            >
              <Input
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={`Message ${partner.name}...`}
                className="h-10 rounded-xl bg-background min-w-0"
                disabled={isSending}
              />
              <Button
                type="submit"
                size="icon"
                className="h-10 w-10 rounded-xl shrink-0"
                disabled={!newMessage.trim() || isSending}
              >
                {isSending ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ReportModal
        open={showReportModal}
        onOpenChange={setShowReportModal}
        targetType="user"
        targetId={partner.id}
        targetName={partner.name}
        targetUserId={partner.id}
        context="Direct Partner Chat"
      />
    </>
  );
};

export default PartnerChatDialog;
