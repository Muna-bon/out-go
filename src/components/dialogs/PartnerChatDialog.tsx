import { useState, useEffect, useRef, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, RefreshCw, MessageCircle, Calendar } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

interface ChatMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  message: string;
  read?: boolean;
  created_at: string;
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
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(async () => {
    if (!partner?.id) return;
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      setCurrentUser(user);

      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .or(
          `and(sender_id.eq.${user.id},receiver_id.eq.${partner.id}),and(sender_id.eq.${partner.id},receiver_id.eq.${user.id})`
        )
        .order("created_at", { ascending: true });

      if (error) {
        console.warn("Load messages warning:", error.message);
      } else if (Array.isArray(data)) {
        setMessages(data);

        // Mark incoming unread messages as read
        const unreadIds = data
          .filter((m) => m.receiver_id === user.id && m.sender_id === partner.id && !m.read)
          .map((m) => m.id);
        if (unreadIds.length > 0) {
          await supabase.from("messages").update({ read: true }).in("id", unreadIds);
        }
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

    // Poll cleanly while chat modal is open so replies appear automatically
    const interval = setInterval(loadMessages, 4000);

    // Also subscribe to Realtime changes on public.messages
    const channel = supabase
      .channel(`chat-${partner.id}`)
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
  }, [open, partner?.id, loadMessages]);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, open]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = newMessage.trim();
    if (!text || !partner?.id) return;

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

      // Send a bell notification to the partner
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden gap-0">
        <DialogHeader className="p-4 pr-10 border-b border-border bg-muted/30">
          <div className="flex items-center gap-3">
            {partner.avatarUrl ? (
              <img
                src={partner.avatarUrl}
                alt={partner.name}
                className="w-10 h-10 rounded-xl object-cover"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-primary-foreground font-bold">
                {partner.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="text-left">
              <DialogTitle className="text-base">{partner.name}</DialogTitle>
              <DialogDescription className="text-xs">
                {partner.activityType || "Activity Partner"}
                {partner.location ? ` • ${partner.location}` : ""}
              </DialogDescription>
            </div>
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
                Say hello, discuss workout goals, or agree on a meetup spot and time.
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
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                      isSessionInvite
                        ? "bg-primary/10 border border-primary/30 text-foreground"
                        : isMine
                          ? "bg-primary text-primary-foreground rounded-br-sm"
                          : "bg-muted text-foreground rounded-bl-sm"
                    }`}
                  >
                    {isSessionInvite && (
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-primary mb-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Session Proposal
                      </div>
                    )}
                    <p className="whitespace-pre-wrap leading-relaxed">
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

        {/* Message Input */}
        <form
          onSubmit={handleSend}
          className="p-3 border-t border-border bg-muted/20 flex items-center gap-2"
        >
          <Input
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder={`Message ${partner.name}...`}
            className="h-10 rounded-xl bg-background"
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
      </DialogContent>
    </Dialog>
  );
};

export default PartnerChatDialog;
