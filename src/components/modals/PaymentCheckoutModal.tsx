import { useState, useMemo, useEffect } from "react";
import {
  CreditCard,
  ShieldCheck,
  RefreshCw,
  Lock,
  Info,
  AlertTriangle,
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
  isValidPaystackPublicKey,
  loadPaystackScript,
  sanitizePaystackKey,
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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
  const cleanGrossAmount = Math.max(0, Number(grossAmount) || 0);
  const breakdown = useMemo(
    () => calculateFeeBreakdown(cleanGrossAmount, kind),
    [cleanGrossAmount, kind]
  );

  const [payerEmail, setPayerEmail] = useState("member@outgo.app");
  const [cardLabel, setCardLabel] = useState("4084 0841 2290 4081");
  const [expiry, setExpiry] = useState("12/28");
  const [cvv, setCvv] = useState("408");
  const [isProcessing, setIsProcessing] = useState(false);
  const [gatewayWarning, setGatewayWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setGatewayWarning(null);
      setIsProcessing(false);
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      const email = (data?.user?.email || "").trim();
      if (EMAIL_RE.test(email)) {
        setPayerEmail(email);
      }
    });
  }, [open]);

  const cleanPaystackKey = sanitizePaystackKey(cfg.paystackPublicKey);
  const isSecretKeyMistake = cleanPaystackKey.toLowerCase().startsWith("sk_");
  const hasValidPaystackKey = isValidPaystackPublicKey(cleanPaystackKey);

  const runSandboxSuccess = async (reference: string) => {
    await new Promise((r) => setTimeout(r, 700));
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
  };

  const handlePayWithPaystackOrTest = async (forceSandbox = false) => {
    if (cleanGrossAmount <= 0) {
      toast.error("Ticket or plan price must be greater than 0.");
      return;
    }

    const sanitizedEmail = EMAIL_RE.test(payerEmail.trim())
      ? payerEmail.trim()
      : "member@outgo.app";

    setGatewayWarning(null);
    setIsProcessing(true);

    try {
      const reference = `OUTGO_${Date.now()}_${Math.floor(Math.random() * 9000 + 1000)}`;

      if (!forceSandbox && hasValidPaystackKey) {
        const loaded = await loadPaystackScript();
        if (loaded && (window as any).PaystackPop) {
          // Paystack Nigeria standard test keys default to NGN; kobo/cents must be integer >= 100
          const amountMinor = Math.max(100, Math.round(cleanGrossAmount * 100));

          const handler = (window as any).PaystackPop.setup({
            key: cleanPaystackKey,
            email: sanitizedEmail,
            amount: amountMinor,
            currency: breakdown.currency,
            ref: reference,
            metadata: {
              custom_fields: [
                { display_name: "Item", variable_name: "item_title", value: itemTitle },
                { display_name: "Platform Fee", variable_name: "fee_percent", value: `${breakdown.feePercent}%` },
              ],
            },
            callback: function (response: any) {
              Promise.resolve(
                onSuccess({
                  reference: response?.reference || reference,
                  grossAmount: breakdown.grossAmount,
                  feePercent: breakdown.feePercent,
                  platformFeeAmount: breakdown.platformFeeAmount,
                  netPayout: breakdown.recipientNetPayout,
                  currency: breakdown.currency,
                  gateway: "paystack_test",
                })
              )
                .then(() => {
                  setIsProcessing(false);
                  onOpenChange(false);
                })
                .catch((err: any) => {
                  setIsProcessing(false);
                  toast.error(err?.message || "Payment succeeded, but saving booking failed.");
                });
            },
            onClose: function () {
              setIsProcessing(false);
              toast.info("Checkout closed before payment completion.");
            },
          });

          handler.openIframe();
          return;
        } else {
          setGatewayWarning(
            "Paystack inline script could not be loaded (network or adblocker). You can complete this test payment using OutGo Sandbox below."
          );
          setIsProcessing(false);
          return;
        }
      }

      if (!forceSandbox && cleanPaystackKey && !hasValidPaystackKey) {
        setGatewayWarning(
          isSecretKeyMistake
            ? "A Paystack Secret Key (sk_...) is configured instead of a Public Key (pk_test_...). Update Admin Settings or use OutGo Sandbox Test Checkout below."
            : "The configured Paystack Public Key format looks invalid (expected pk_test_...). Update Admin Settings or use OutGo Sandbox below."
        );
        setIsProcessing(false);
        return;
      }

      await runSandboxSuccess(reference);
    } catch (err: any) {
      const msg = err?.message || "Paystack rejected a parameter.";
      setGatewayWarning(
        `Gateway error: ${msg}. If your Paystack test account expects NGN currency, switch currency to NGN in Admin Settings, or finish via Sandbox Test.`
      );
      toast.error(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md rounded-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <CreditCard className="h-5 w-5 text-primary shrink-0" />
            Complete Booking Payment
          </DialogTitle>
          <DialogDescription className="text-sm">
            {itemTitle} {itemSubtitle ? `• ${itemSubtitle}` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Transparent Breakdown */}
          <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                {kind === "gym_membership" ? "Membership Plan" : "Registration Fee"}
              </span>
              <span className="font-semibold text-foreground tabular-nums">
                {formatMoney(breakdown.grossAmount, breakdown.currency)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>OutGo Platform Deduction ({breakdown.feePercent}%)</span>
              <span className="tabular-nums">-{formatMoney(breakdown.platformFeeAmount, breakdown.currency)}</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="truncate">Net payout to {recipientName}</span>
              <span className="font-medium text-foreground tabular-nums shrink-0">
                {formatMoney(breakdown.recipientNetPayout, breakdown.currency)}
              </span>
            </div>
            <div className="pt-2 border-t border-border flex items-center justify-between font-bold text-base">
              <span>Total You Pay</span>
              <span className="text-primary tabular-nums">
                {formatMoney(breakdown.grossAmount, breakdown.currency)}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="checkout-email" className="text-xs">Receipt Email</Label>
            <Input
              id="checkout-email"
              type="email"
              value={payerEmail}
              onChange={(e) => setPayerEmail(e.target.value)}
              className="h-10 text-sm"
              placeholder="you@example.com"
            />
          </div>

          {gatewayWarning && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{gatewayWarning}</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handlePayWithPaystackOrTest(true)}
                disabled={isProcessing}
                className="w-full h-8 text-xs bg-white border-amber-300 hover:bg-amber-100/60"
              >
                Use OutGo Sandbox Test Checkout Instead
              </Button>
            </div>
          )}

          {hasValidPaystackKey ? (
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs text-foreground flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Paystack Checkout Connected</p>
                <p className="text-muted-foreground mt-0.5">
                  Clicking pay opens Paystack's secure payment popup in{" "}
                  {cleanPaystackKey.startsWith("pk_test_") ? "Test Mode" : "Live Mode"} ({breakdown.currency}).
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-border bg-card p-3.5 text-xs text-muted-foreground flex items-start gap-2">
                <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <span>
                  Running in <strong>OutGo Sandbox Test Mode</strong> (no real charge). Add a Paystack Test Public Key (<code className="text-foreground">pk_test_...</code>) in Admin Settings or Vercel anytime.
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
            type="button"
            onClick={() => handlePayWithPaystackOrTest(false)}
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
