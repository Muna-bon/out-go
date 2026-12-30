import { useState, useEffect, useCallback, useId } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useUnreadMessages() {
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [unreadBySender, setUnreadBySender] = useState<Record<string, number>>({});
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const refreshUnread = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setUnreadTotal(0);
        setUnreadBySender({});
        return;
      }

      const { data: rows, error } = await supabase
        .from("messages")
        .select("id, sender_id")
        .eq("receiver_id", user.id)
        .eq("read", false);

      if (!error && Array.isArray(rows)) {
        const counts: Record<string, number> = {};
        rows.forEach((r: any) => {
          if (r.sender_id) {
            counts[r.sender_id] = (counts[r.sender_id] || 0) + 1;
          }
        });
        setUnreadBySender(counts);
        setUnreadTotal(rows.length);
      }
    } catch {
      // ignore transient poll failures
    }
  }, []);

  useEffect(() => {
    refreshUnread();

    const interval = setInterval(refreshUnread, 10000);

    const onMessagesRead = () => {
      refreshUnread();
    };
    window.addEventListener("outgo-messages-read", onMessagesRead);

    const {
      data: { subscription: authSub },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setUnreadTotal(0);
        setUnreadBySender({});
      } else {
        refreshUnread();
      }
    });

    // Unique per-component-instance topic avoids Supabase singleton channel collision crashes
    const channelName = `unread-messages-${instanceId}-${Math.random().toString(36).slice(2, 8)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages" },
        () => {
          refreshUnread();
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      window.removeEventListener("outgo-messages-read", onMessagesRead);
      authSub.unsubscribe();
      supabase.removeChannel(channel);
    };
  }, [refreshUnread, instanceId]);

  return { unreadTotal, unreadBySender, refreshUnread };
}
