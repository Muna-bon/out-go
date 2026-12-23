import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney, getPlatformFeeConfig } from "@/lib/payments";
import { Activity, ExternalLink, Loader2, RefreshCw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

export default function AdminEvents() {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const currency = getPlatformFeeConfig().currency;

  const loadEvents = async () => {
    setLoading(true);
    try {
      const rpc = await supabase.rpc("admin_get_all_events");
      if (!rpc.error && Array.isArray(rpc.data)) {
        setEvents(rpc.data);
      } else {
        const direct = await supabase
          .from("events")
          .select("*")
          .order("created_at", { ascending: false });
        setEvents(direct.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (!q) return true;
      return (
        (ev.title || "").toLowerCase().includes(q) ||
        (ev.category || "").toLowerCase().includes(q) ||
        (ev.location || "").toLowerCase().includes(q) ||
        (ev.organizer || "").toLowerCase().includes(q)
      );
    });
  }, [events, search]);

  const handleDeleteEvent = async (ev: any) => {
    setDeletingId(ev.id);
    const { error } = await supabase.from("events").delete().eq("id", ev.id);
    setDeletingId(null);
    if (error) {
      toast.error("Unable to delete activity: " + error.message);
    } else {
      toast.success(`Removed "${ev.title}".`);
      loadEvents();
    }
  };

  return (
    <AdminLayout
      title="Activities & Experiences"
      subtitle="Monitor member-hosted workouts, ticket pricing, capacity, and compliance."
      actions={
        <Button type="button" variant="outline" size="sm" onClick={loadEvents} className="rounded-xl">
          <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      }
    >
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search activities by title, host, or location..."
          className="pl-10 bg-white rounded-xl"
        />
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          <Activity className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          No database activities found.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Activity</th>
                  <th className="py-3.5 px-4">Schedule & Location</th>
                  <th className="py-3.5 px-4">Pricing</th>
                  <th className="py-3.5 px-4">Attendance</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((ev) => {
                  const price = Number(ev.price) || 0;
                  return (
                    <tr key={ev.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 min-w-[200px]">
                        <div className="font-semibold text-slate-950">{ev.title}</div>
                        <div className="text-xs text-slate-500">
                          {ev.category || "Fitness"} · Host: {ev.organizer || "OutGo Host"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 min-w-[160px]">
                        <div>{ev.date || "TBD"} · {ev.time || ""}</div>
                        <div className="text-slate-400 truncate max-w-[200px]">{ev.location}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge
                          variant="outline"
                          className={
                            price > 0
                              ? "bg-blue-50 text-blue-700 border-blue-200"
                              : "bg-slate-100 text-slate-700 border-slate-200"
                          }
                        >
                          {price > 0 ? formatMoney(price, currency) : "Free"}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 tabular-nums">
                        {ev.registered || 1}/{ev.capacity || 25}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <Button asChild variant="outline" size="sm" className="h-8 rounded-lg text-xs">
                            <Link to={`/activity/${ev.id}`}>
                              View
                              <ExternalLink className="w-3 h-3 ml-1" />
                            </Link>
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={deletingId === ev.id}
                            onClick={() => handleDeleteEvent(ev)}
                            className="h-8 rounded-lg text-xs"
                          >
                            <Trash2 className="w-3.5 h-3.5 mr-1" />
                            Remove
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
