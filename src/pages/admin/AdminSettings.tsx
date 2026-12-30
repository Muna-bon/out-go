import { useState } from "react";
import AdminLayout from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  getPlatformFeeConfig,
  isValidPaystackPublicKey,
  sanitizePaystackKey,
  savePlatformFeeConfig,
  type PlatformFeeConfig,
} from "@/lib/payments";
import { CheckCircle2, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";

export default function AdminSettings() {
  const [config, setConfig] = useState<PlatformFeeConfig>(() => getPlatformFeeConfig());

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const actFee = Math.max(0, Math.min(30, Number(config.activityFeePercent) || 0));
    const memFee = Math.max(0, Math.min(30, Number(config.membershipFeePercent) || 0));
    const cleanKey = sanitizePaystackKey(config.paystackPublicKey);
    if (cleanKey.toLowerCase().startsWith("sk_")) {
      toast.error("Secret Key entered instead of Public Key", {
        description: "Please paste your Paystack Public Key starting with pk_test_ (never expose sk_ secret keys in frontend settings).",
      });
      return;
    }
    if (cleanKey && !isValidPaystackPublicKey(cleanKey)) {
      toast.error("Invalid Paystack Public Key format", {
        description: "Expected format: pk_test_... or pk_live_...",
      });
      return;
    }
    savePlatformFeeConfig({
      ...config,
      activityFeePercent: actFee,
      membershipFeePercent: memFee,
      paystackPublicKey: cleanKey,
    });
    setConfig((prev) => ({ ...prev, paystackPublicKey: cleanKey }));
    toast.success("Platform monetization & gateway settings saved.");
  };

  return (
    <AdminLayout
      title="Platform Settings & Fee Structure"
      subtitle="Control platform commission rates, test/live Paystack keys, and default currency."
    >
      <form onSubmit={handleSave} className="max-w-3xl space-y-6">
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-950">Commission Percentages</h2>
              <p className="text-xs text-slate-500">
                Applies cleanly to paid activity tickets and monthly gym memberships.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    activityFeePercent: 2,
                    membershipFeePercent: 2,
                  }))
                }
                className="h-8 text-xs rounded-lg"
              >
                Use 2% Launch Rate
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    activityFeePercent: 5,
                    membershipFeePercent: 5,
                  }))
                }
                className="h-8 text-xs rounded-lg border-blue-200 text-blue-700 bg-blue-50/50"
              >
                <Sparkles className="w-3 h-3 mr-1" />
                Use 5% Recommended
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="act-fee">Paid Activity Fee (%)</Label>
              <Input
                id="act-fee"
                type="number"
                min="0"
                max="30"
                step="0.5"
                value={config.activityFeePercent}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, activityFeePercent: Number(e.target.value) }))
                }
                className="rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="mem-fee">Gym Membership Fee (%)</Label>
              <Input
                id="mem-fee"
                type="number"
                min="0"
                max="30"
                step="0.5"
                value={config.membershipFeePercent}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, membershipFeePercent: Number(e.target.value) }))
                }
                className="rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="curr-select">Default Currency</Label>
              <Select
                value={config.currency}
                onValueChange={(v) => setConfig((p) => ({ ...p, currency: v as "NGN" | "USD" }))}
              >
                <SelectTrigger id="curr-select" className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NGN">NGN (₦) — Paystack Standard</SelectItem>
                  <SelectItem value="USD">USD ($) — International</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Paystack Gateway & Approvals</h2>
            <p className="text-xs text-slate-500 mt-1">
              Paste your free Paystack Test Public Key (<code className="text-slate-800">pk_test_...</code>) to run live test checkouts, or leave blank to use OutGo's built-in Sandbox Test Checkout.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="paystack-key">Paystack Public Key (Optional Test / Live Key)</Label>
            <Input
              id="paystack-key"
              value={config.paystackPublicKey}
              onChange={(e) => setConfig((p) => ({ ...p, paystackPublicKey: e.target.value }))}
              placeholder="pk_test_xxxxxxxxxxxxxxxxxxxxxxxx"
              className="rounded-xl font-mono text-xs"
            />
          </div>

          <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <div>
              <p className="text-sm font-medium text-slate-950">Auto-approve new partner studios</p>
              <p className="text-xs text-slate-500">
                When off, new gym registrations wait in Pending Review until approved here.
              </p>
            </div>
            <Switch
              checked={config.autoApproveVendors}
              onCheckedChange={(checked) =>
                setConfig((p) => ({ ...p, autoApproveVendors: checked }))
              }
            />
          </div>
        </section>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Changes apply immediately across checkout modals and dashboards.</span>
          </div>

          <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl">
            <Save className="w-4 h-4 mr-2" />
            Save Settings
          </Button>
        </div>
      </form>
    </AdminLayout>
  );
}
