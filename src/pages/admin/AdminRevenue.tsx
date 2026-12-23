import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  fetchAllAdminTransactions,
  formatMoney,
  getPlatformFeeConfig,
  type PaymentTransactionRecord,
} from "@/lib/payments";
import { CreditCard, Loader2, RefreshCw, Settings, TrendingUp, Wallet } from "lucide-react";

export default function AdminRevenue() {
  const [transactions, setTransactions] = useState<PaymentTransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const feeConfig = getPlatformFeeConfig();

  const loadTx = async () => {
    setLoading(true);
    try {
      const list = await fetchAllAdminTransactions();
      setTransactions(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTx();
  }, []);

  const grossTotal = transactions.reduce((sum, tx) => sum + (tx.grossAmount || 0), 0);
  const feeTotal = transactions.reduce((sum, tx) => sum + (tx.platformFeeAmount || 0), 0);
  const netTotal = transactions.reduce((sum, tx) => sum + (tx.netPayout || 0), 0);

  // Unit economics example on a ₦25,000 gym membership or ₦5,000 event
  const sampleTicket = feeConfig.currency === "NGN" ? 25000 : 50;
  const gatewayFee =
    feeConfig.currency === "NGN"
      ? sampleTicket * 0.015 + 100
      : sampleTicket * 0.029 + 0.3;
  const netMarginAt2 = sampleTicket * 0.02 - gatewayFee;
  const netMarginAt5 = sampleTicket * 0.05 - gatewayFee;

  return (
    <AdminLayout
      title="Revenue & Platform Fees"
      subtitle="Audit all paid activities and gym memberships, fee deductions, and business margin."
      actions={
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm" className="rounded-xl">
            <Link to="/admin/settings">
              <Settings className="w-4 h-4 mr-1.5" />
              Configure Rates ({feeConfig.activityFeePercent}% / {feeConfig.membershipFeePercent}%)
            </Link>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={loadTx} className="rounded-xl">
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      }
    >
      {/* Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Gross Transacted</span>
            <CreditCard className="w-4 h-4 text-slate-600" />
          </div>
          <p className="text-2xl font-bold text-slate-950 tabular-nums">
            {formatMoney(grossTotal, feeConfig.currency)}
          </p>
          <p className="text-xs text-slate-500">{transactions.length} completed checkouts</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>OutGo Fee Revenue</span>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-blue-700 tabular-nums">
            {formatMoney(feeTotal, feeConfig.currency)}
          </p>
          <p className="text-xs text-slate-500">
            Active rates: {feeConfig.activityFeePercent}% activity · {feeConfig.membershipFeePercent}% gym
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Host & Partner Payouts</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums">
            {formatMoney(netTotal, feeConfig.currency)}
          </p>
          <p className="text-xs text-slate-500">Payable net of OutGo fee</p>
        </div>
      </section>

      {/* Unit Economics Guidance Card */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Business Pricing Advisory
          </p>
          <h2 className="text-base font-semibold text-slate-950 mt-1">
            Why a 5% platform fee is recommended over 2% for long-term sustainability
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
            <p className="font-semibold text-slate-900">At 2% Fee (Launch Promo)</p>
            <p className="text-slate-600">
              Sample {formatMoney(sampleTicket, feeConfig.currency)} transaction yields{" "}
              {formatMoney(sampleTicket * 0.02, feeConfig.currency)} gross fee. After standard
              gateway processing ({formatMoney(gatewayFee, feeConfig.currency)}), OutGo retains{" "}
              <span className={netMarginAt2 >= 0 ? "font-semibold text-slate-900" : "font-semibold text-red-600"}>
                {formatMoney(netMarginAt2, feeConfig.currency)}
              </span>
              . Great for zero-barrier launch, thin/negative on smaller tickets.
            </p>
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 space-y-1.5">
            <p className="font-semibold text-blue-950">At 5% Fee (Recommended Standard)</p>
            <p className="text-blue-900">
              Sample {formatMoney(sampleTicket, feeConfig.currency)} transaction yields{" "}
              {formatMoney(sampleTicket * 0.05, feeConfig.currency)} gross fee, leaving{" "}
              <span className="font-semibold">{formatMoney(netMarginAt5, feeConfig.currency)}</span>{" "}
              after gateway costs while still letting hosts/gyms keep 95% of revenue. Switch rates anytime in{" "}
              <Link to="/admin/settings" className="underline font-medium">
                Admin Settings
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      {/* Ledger */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-950">Transaction Ledger</h2>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No transactions recorded yet. Test a paid activity or gym membership checkout to see entries populate here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Item & Payer</th>
                  <th className="py-3.5 px-4">Recipient</th>
                  <th className="py-3.5 px-4">Gross</th>
                  <th className="py-3.5 px-4">OutGo Fee</th>
                  <th className="py-3.5 px-4">Net Payout</th>
                  <th className="py-3.5 px-4">Gateway</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 min-w-[200px]">
                      <div className="font-semibold text-slate-950">{tx.itemTitle}</div>
                      <div className="text-xs text-slate-500">
                        {tx.payerName} · <span className="font-mono">{tx.reference}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">
                      {tx.recipientName}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-950 tabular-nums">
                      {formatMoney(tx.grossAmount, tx.currency)}
                    </td>
                    <td className="py-3.5 px-4 text-blue-700 font-medium tabular-nums">
                      {formatMoney(tx.platformFeeAmount, tx.currency)} ({tx.feePercent}%)
                    </td>
                    <td className="py-3.5 px-4 text-emerald-700 font-semibold tabular-nums">
                      {formatMoney(tx.netPayout, tx.currency)}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant="outline" className="text-[11px]">
                        {tx.gateway === "paystack_test" ? "Paystack Test" : "OutGo Sandbox"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminLayout>
  );
}
