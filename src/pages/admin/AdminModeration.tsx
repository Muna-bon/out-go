import { useEffect, useMemo, useState } from "react";
import AdminLayout from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  fetchAdminModerationQueue,
  resolveSafetyItem,
  type SafetyQueueItem,
} from "@/utils/moderation";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Shield,
  ShieldAlert,
  X,
} from "lucide-react";
import { toast } from "sonner";

export default function AdminModeration() {
  const [items, setItems] = useState<SafetyQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "pending" | "resolved">("all");
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadQueue = async () => {
    setLoading(true);
    try {
      const list = await fetchAdminModerationQueue();
      setItems(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  const filtered = useMemo(() => {
    return items.filter((it) => {
      if (filter === "pending") return it.status === "pending";
      if (filter === "resolved") return it.status !== "pending";
      return true;
    });
  }, [items, filter]);

  const handleAction = async (
    item: SafetyQueueItem,
    action: "warned" | "suspended" | "dismissed" | "reinstated"
  ) => {
    setBusyId(item.id);
    try {
      await resolveSafetyItem(item, action, noteById[item.id]);
      const labelMap = {
        warned: "Warning issued to user",
        suspended: "User account suspended",
        dismissed: "Report dismissed",
        reinstated: "User account reinstated",
      };
      toast.success(labelMap[action]);
      await loadQueue();
    } catch {
      toast.error("Failed to apply moderation decision.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminLayout
      title="Safety Flags & User Reports"
      subtitle="Review auto-flagged messages and member reports across chats, activities, partners, and vendor listings."
      actions={
        <Button type="button" variant="outline" size="sm" onClick={loadQueue} className="rounded-xl">
          <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "pending", "resolved"] as const).map((tab) => (
          <Button
            key={tab}
            type="button"
            variant={filter === tab ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(tab)}
            className={`rounded-xl capitalize ${
              filter === tab ? "bg-slate-950 text-white" : "bg-white"
            }`}
          >
            {tab}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <Shield className="w-8 h-8 text-emerald-500 mx-auto" />
          <p className="text-sm font-medium text-slate-900">Safety queue is clear</p>
          <p className="text-xs text-slate-500">
            Any flagged messages or community reports across OutGo appear here for review.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className={
                        item.kind === "auto_flag"
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : "bg-red-50 text-red-700 border-red-200"
                      }
                    >
                      {item.kind === "auto_flag" ? "Auto-Flagged Message" : "User Report"}
                    </Badge>
                    <Badge variant="outline">{item.category}</Badge>
                    <Badge
                      className={
                        item.status === "pending"
                          ? "bg-slate-900 text-white border-0"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }
                    >
                      {item.status}
                    </Badge>
                  </div>
                  <h3 className="text-base font-semibold text-slate-950">
                    Target: {item.targetName || item.offendingUserEmail || item.targetType}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Submitted: {new Date(item.createdAt).toLocaleString()}
                    {item.reporterEmail ? ` · Reporter: ${item.reporterEmail}` : ""}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5 text-sm">
                <p className="text-slate-900 font-medium flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-red-500 shrink-0" />
                  {item.reason}
                </p>
                {item.excerpt && (
                  <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg p-2.5 font-mono break-words">
                    "{item.excerpt}"
                  </p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <Input
                  value={noteById[item.id] || ""}
                  onChange={(e) =>
                    setNoteById((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  placeholder="Optional admin decision note..."
                  className="h-9 text-xs rounded-xl bg-slate-50 flex-1"
                />

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === item.id}
                    onClick={() => handleAction(item, "warned")}
                    className="h-8 rounded-lg text-xs"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 mr-1 text-amber-600" />
                    Warn
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={busyId === item.id}
                    onClick={() => handleAction(item, "suspended")}
                    className="h-8 rounded-lg text-xs"
                  >
                    <Ban className="w-3.5 h-3.5 mr-1" />
                    Suspend Account
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === item.id}
                    onClick={() => handleAction(item, "reinstated")}
                    className="h-8 rounded-lg text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                    Reinstate
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={busyId === item.id}
                    onClick={() => handleAction(item, "dismissed")}
                    className="h-8 rounded-lg text-xs text-slate-500"
                  >
                    <X className="w-3.5 h-3.5 mr-1" />
                    Dismiss
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
