import { useState, useMemo } from "react";
import {
  CreditCard,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  Lock,
  Info,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  calculateFeeBreakdown,
  formatMoney,
  getPlatformFeeConfig,
  loadPaystackScript,
  PaymentTransactionRecord,
} from "@/lib/payments";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface PaymentCheckoutModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  itemTitle: string;
  itemSubtitle?: string;
  kind: "activity_ticket" | "gym_membership" | "vendor_service";
  grossAmount: number;
  recipientName: string;
  onSuccess: (result: {
    reference: string;
    grossAmount: number;
    feePercent: number;
    platformFeeAmount: number;
    netPayout: number;
    currency: "NGN" | "USD";
    gateway: "paystack_test" | "outgo_sandbox";
  }) => Promise<void> | void;
}

export const PaymentCheckoutModal = ({
  open,
  onOpenChange,
  itemTitle,
  itemSubtitle,
  kind,
  grossAmount,
  recipientName,
  onSuccess,
}: PaymentCheckoutModalProps) => {
  const cfg = getPlatformFeeConfig();
  const breakdown = useMemo(
    () => calculateFeeBreakdown(grossAmount, kind),
    [grossAmount, kind]
  );

  const [cardLabel, setCardLabel] = useState("4084 0841 2290 4081");
  const [expiry, setExpiry] = useState("12/28");
  const [cvv, setCvv] = useState("408");
  const [isProcessing, setIsProcessing] = useState(false);

  const handlePayWithPaystackOrTest = async () => {
    setIsProcessing(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const buyerEmail = user?.email || "member@outgo.app";
      const reference = `OUTGO-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

      // Use real Paystack Inline Checkout if user configured a Paystack Test/Live Public Key
      if (cfg.paystackPublicKey && cfg.paystackPublicKey.startsWith("pk_")) {
        const loaded = await loadPaystackScript();
        if (loaded && (window as any).PaystackPop) {
          const handler = (window as any).PaystackPop.setup({
            key: cfg.paystackPublicKey,
            email: buyerEmail,
            amount: Math.round(grossAmount * 100), // kobo / cents
            currency: breakdown.currency,
            ref: reference,
            metadata: {
              custom_fields: [
                { display_name: "Item", variable_name: "item_title", value: itemTitle },
                { display_name: "Platform Fee", variable_name: "fee_percent", value: `${breakdown.feePercent}%` },
              ],
            },
            callback: async (response: any) => {
              await onSuccess({
                reference: response.reference || reference,
                grossAmount: breakdown.grossAmount,
                feePercent: breakdown.feePercent,
                platformFeeAmount: breakdown.platformFeeAmount,
                netPayout: breakdown.recipientNetPayout,
                currency: breakdown.currency,
                gateway: "paystack_test",
              });
              setIsProcessing(false);
              onOpenChange(false);
            },
            onClose: () => {
              toast.info("Checkout closed before payment completion.");
              setIsProcessing(false);
            },
          });
          handler.openIframe();
          return;
        }
      }

      // Built-in OutGo Sandbox Test Gateway (works immediately for testing)
      await new Promise((r) => setTimeout(r, 900));
      await onSuccess({
        reference,
        grossAmount: breakdown.grossAmount,
        feePercent: breakdown.feePercent,
        platformFeeAmount: breakdown.platformFeeAmount,
        netPayout: breakdown.recipientNetPayout,
        currency: breakdown.currency,
        gateway: "outgo_sandbox",
      });

      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message || "Payment failed. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const hasPaystackKey = Boolean(cfg.paystackPublicKey && cfg.paystackPublicKey.startsWith("pk_"));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md rounded-2xl p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            Complete Booking Payment
          </DialogTitle>
          <DialogDescription>
            {itemTitle} {itemSubtitle ? `• ${itemSubtitle}` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Transparent Breakdown */}
          <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                {kind === "gym_membership" ? "Membership Plan" : "Registration Fee"}
              </span>
              <span className="font-semibold text-foreground">
                {formatMoney(breakdown.grossAmount, breakdown.currency)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                OutGo Platform Deduction ({breakdown.feePercent}%)
              </span>
              <span>-{formatMoney(breakdown.platformFeeAmount, breakdown.currency)}</span>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Net payout to {recipientName}</span>
              <span className="font-medium text-foreground">
                {formatMoney(breakdown.recipientNetPayout, breakdown.currency)}
              </span>
            </div>
            <div className="pt-2 border-t border-border flex items-center justify-between font-bold text-base">
              <span>Total You Pay</span>
              <span className="text-primary">
                {formatMoney(breakdown.grossAmount, breakdown.currency)}
              </span>
            </div>
          </div>

          {hasPaystackKey ? (
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs text-foreground flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Paystack Checkout Connected</p>
                <p className="text-muted-foreground mt-0.5">
                  Clicking pay opens Paystack's secure payment popup in {cfg.paystackPublicKey.startsWith("pk_test_") ? "Test Mode" : "Live Mode"}.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-border bg-card p-3.5 text-xs text-muted-foreground flex items-start gap-2">
                <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <span>
                  Running in <strong>OutGo Sandbox Test Mode</strong> (no real charge). Admin can connect a free Paystack Test Key anytime in Settings.
                </span>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="test-card" className="text-xs">Test Card Number</Label>
                <Input
                  id="test-card"
                  value={cardLabel}
                  onChange={(e) => setCardLabel(e.target.value)}
                  className="h-10 font-mono text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="test-exp" className="text-xs">Expiry</Label>
                  <Input
                    id="test-exp"
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                    className="h-10 font-mono text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="test-cvv" className="text-xs">CVV</Label>
                  <Input
                    id="test-cvv"
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value)}
                    className="h-10 font-mono text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          <Button
            onClick={handlePayWithPaystackOrTest}
            disabled={isProcessing}
            className="w-full h-11 gap-2 font-semibold"
          >
            {isProcessing ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Processing Payment...
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" />
                Pay {formatMoney(breakdown.grossAmount, breakdown.currency)}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PaymentCheckoutModal;
