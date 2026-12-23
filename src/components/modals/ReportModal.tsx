import { useState } from "react";
import { Flag, ShieldAlert, RefreshCw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { submitUserReport } from "@/utils/moderation";
import { toast } from "sonner";

interface ReportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetType: "user" | "activity" | "vendor" | "message";
  targetId: string;
  targetName: string;
  targetUserId?: string;
  context: string;
}

const REPORT_REASONS = [
  "Inappropriate / Sexual Solicitation",
  "Harassment or Abusive Behavior",
  "Scam, Phishing or Fraudulent Payment",
  "Fake Listing or Impersonation",
  "Unsafe Meetup Conduct",
  "Spam or Promotional Abuse",
  "Other Policy Violation",
];

export const ReportModal = ({
  open,
  onOpenChange,
  targetType,
  targetId,
  targetName,
  targetUserId,
  context,
}: ReportModalProps) => {
  const [category, setCategory] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim() || details.trim().length < 10) {
      toast.error("Please provide at least a brief description (10+ characters) so our admin team can review.");
      return;
    }

    setIsSubmitting(true);
    try {
      await submitUserReport({
        targetType,
        targetId,
        targetName,
        targetUserId,
        category,
        details: details.trim(),
        context,
      });

      toast.success("Report submitted to OutGo Safety", {
        description: "Our admin team has received your report and will review the account promptly.",
      });
      setDetails("");
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message || "Failed to submit report. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <ShieldAlert className="h-5 w-5 text-destructive" />
            Report {targetType === "user" ? "Member" : targetType === "vendor" ? "Partner / Gym" : "Listing"}
          </DialogTitle>
          <DialogDescription>
            Reporting <strong>{targetName}</strong> sends an immediate alert to OutGo administrators for safety review.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="report-reason">Reason for report</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="report-reason">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REPORT_REASONS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="report-details">What happened? *</Label>
            <Textarea
              id="report-details"
              placeholder="Describe the inappropriate behavior, message, or safety issue..."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              rows={4}
              required
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="destructive" className="gap-2" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Flag className="h-4 w-4" />
                  Submit Report
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ReportModal;
