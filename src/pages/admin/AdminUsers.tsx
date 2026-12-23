import { useEffect, useMemo, useState } from "react";
import AdminLayout from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { Ban, CheckCircle2, Loader2, Mail, RefreshCw, Search, Shield, Users } from "lucide-react";
import { toast } from "sonner";

interface AdminProfile {
  id: string;
  name?: string | null;
  email?: string | null;
  location?: string | null;
  activity_type?: string | null;
  role?: string | null;
  rating?: number | null;
  completed_pairings?: number | null;
  is_online?: boolean | null;
}

export default function AdminUsers() {
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadProfiles = async () => {
    setLoading(true);
    try {
      const rpc = await supabase.rpc("admin_get_all_profiles");
      if (!rpc.error && Array.isArray(rpc.data)) {
        setProfiles(rpc.data as AdminProfile[]);
      } else {
        const direct = await supabase.from("profiles").select("*");
        setProfiles((direct.data || []) as AdminProfile[]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter((u) => {
      const r = (u.role || "user").toLowerCase();
      const matchesRole = roleFilter === "all" || r === roleFilter;
      const matchesQuery =
        !q ||
        (u.name || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.location || "").toLowerCase().includes(q);
      return matchesRole && matchesQuery;
    });
  }, [profiles, search, roleFilter]);

  const handleUpdateRole = async (user: AdminProfile, newRole: string) => {
    if (
      (user.email || "").toLowerCase() === "maimunahussaini66@gmail.com" &&
      newRole !== "super_admin" &&
      newRole !== "admin"
    ) {
      toast.error("Primary super admin account cannot be suspended or demoted.");
      return;
    }

    setBusyId(user.id);
    const { error } = await supabase
      .from("profiles")
      .update({ role: newRole })
      .eq("id", user.id);

    if (error) {
      toast.error("Role update failed: " + error.message);
    } else {
      if (newRole === "suspended") {
        await supabase.from("notifications").insert({
          user_id: user.id,
          title: "OutGo Account Suspended",
          message:
            "Your OutGo account has been temporarily restricted following an administrator safety review.",
          type: "system",
          read: false,
        });
      }
      toast.success(`Updated ${user.name || user.email} to ${newRole}.`);
      await loadProfiles();
    }
    setBusyId(null);
  };

  const handleWarnUser = async (user: AdminProfile) => {
    setBusyId(user.id);
    const { error } = await supabase.from("notifications").insert({
      user_id: user.id,
      title: "OutGo Community Guidelines Notice",
      message:
        "An administrator issued a safety warning on your account. Please ensure all messages and listings follow OutGo community guidelines.",
      type: "system",
      read: false,
    });
    setBusyId(null);
    if (error) toast.error("Failed to send notice: " + error.message);
    else toast.success(`Warning notice delivered to ${user.name || user.email}.`);
  };

  return (
    <AdminLayout
      title="Users & Account Controls"
      subtitle="View members, studio owners, administrators, and suspended accounts across the platform."
      actions={
        <Button type="button" variant="outline" size="sm" onClick={loadProfiles} className="rounded-xl">
          <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      }
    >
      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users by name, email, or city..."
            className="pl-10 bg-white rounded-xl"
          />
        </div>
        <div className="sm:col-span-4">
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="bg-white rounded-xl">
              <SelectValue placeholder="Filter by role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles ({profiles.length})</SelectItem>
              <SelectItem value="user">Members (user)</SelectItem>
              <SelectItem value="vendor">Vendors (vendor)</SelectItem>
              <SelectItem value="admin">Admins (admin)</SelectItem>
              <SelectItem value="super_admin">Super Admins</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          No users matched your search.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">User</th>
                  <th className="py-3.5 px-4">Location & Focus</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((u) => {
                  const role = (u.role || "user").toLowerCase();
                  const isSuspended = role === "suspended";
                  const isPrimaryAdmin = (u.email || "").toLowerCase() === "maimunahussaini66@gmail.com";

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 min-w-[200px]">
                        <div className="font-semibold text-slate-950">{u.name || "Unnamed User"}</div>
                        <div className="text-xs text-slate-500 break-all">{u.email}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 min-w-[160px]">
                        <div>{u.location || "Location unset"}</div>
                        <div className="text-slate-400">
                          {u.activity_type || "General"} · {u.completed_pairings || 0} pairings
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge
                          variant="outline"
                          className={
                            isSuspended
                              ? "bg-red-50 text-red-700 border-red-200"
                              : role.includes("admin")
                              ? "bg-blue-50 text-blue-700 border-blue-200"
                              : role === "vendor"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-700 border-slate-200"
                          }
                        >
                          {role}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Select
                            value={role}
                            onValueChange={(val) => handleUpdateRole(u, val)}
                            disabled={busyId === u.id || isPrimaryAdmin}
                          >
                            <SelectTrigger className="h-8 w-[130px] text-xs rounded-lg bg-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="user">Member</SelectItem>
                              <SelectItem value="vendor">Vendor</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                              <SelectItem value="super_admin">Super Admin</SelectItem>
                              <SelectItem value="suspended">Suspended</SelectItem>
                            </SelectContent>
                          </Select>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busyId === u.id}
                            onClick={() => handleWarnUser(u)}
                            className="h-8 rounded-lg text-xs"
                          >
                            <Mail className="w-3.5 h-3.5 mr-1" />
                            Warn
                          </Button>

                          {!isPrimaryAdmin && (
                            <Button
                              type="button"
                              variant={isSuspended ? "outline" : "destructive"}
                              size="sm"
                              disabled={busyId === u.id}
                              onClick={() =>
                                handleUpdateRole(u, isSuspended ? "user" : "suspended")
                              }
                              className="h-8 rounded-lg text-xs"
                            >
                              {isSuspended ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                                  Reinstate
                                </>
                              ) : (
                                <>
                                  <Ban className="w-3.5 h-3.5 mr-1" />
                                  Suspend
                                </>
                              )}
                            </Button>
                          )}

                          {isPrimaryAdmin && (
                            <span className="inline-flex items-center gap-1 text-xs text-blue-600 font-medium px-2">
                              <Shield className="w-3.5 h-3.5" />
                              Owner
                            </span>
                          )}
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
