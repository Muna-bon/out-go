import { Clock } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const TIME_OPTIONS = (() => {
  const slots: { value: string; label: string }[] = [];
  // Order daytime/evening athletic hours first (5:00 AM -> 11:30 PM), then late night (12:00 AM -> 4:30 AM)
  const orderedHours = [
    5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23,
    0, 1, 2, 3, 4,
  ];
  orderedHours.forEach((hour24) => {
    [0, 30].forEach((minute) => {
      const period = hour24 >= 12 ? "PM" : "AM";
      const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
      const minStr = minute === 0 ? "00" : "30";
      const label = `${hour12}:${minStr} ${period}`;
      slots.push({ value: label, label });
    });
  });
  return slots;
})();

/**
 * Formats 24h ("13:12") or 12h ("6:30 AM") strings cleanly into 12-hour AM/PM display.
 */
export function formatTimeDisplay(raw?: string | null): string {
  if (!raw || !raw.trim()) return "TBD";
  const s = raw.trim();
  if (/am|pm/i.test(s)) return s.toUpperCase();

  const match = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return s;

  const h = parseInt(match[1], 10);
  const m = match[2];
  if (Number.isNaN(h) || h < 0 || h > 23) return s;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${period}`;
}

/**
 * Maps legacy 24h values like "07:00" or "13:30" to the closest dropdown label ("7:00 AM", "1:30 PM").
 */
function normalizeToSlotValue(raw?: string): string {
  if (!raw) return "";
  const formatted = formatTimeDisplay(raw);
  const exact = TIME_OPTIONS.find(
    (opt) => opt.value.toLowerCase() === formatted.toLowerCase()
  );
  if (exact) return exact.value;

  const m = formatted.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m) {
    const mins = parseInt(m[2], 10);
    const snapped = mins < 15 ? "00" : mins < 45 ? "30" : "30";
    const candidate = `${parseInt(m[1], 10)}:${snapped} ${m[3].toUpperCase()}`;
    if (TIME_OPTIONS.some((o) => o.value === candidate)) return candidate;
  }
  return formatted;
}

interface TimeSelectFieldProps {
  id?: string;
  value?: string;
  onChange: (timeWithPeriod: string) => void;
  placeholder?: string;
  className?: string;
}

export function TimeSelectField({
  id,
  value,
  onChange,
  placeholder = "Select time (AM/PM)",
  className,
}: TimeSelectFieldProps) {
  const normalizedValue = normalizeToSlotValue(value);

  return (
    <Select value={normalizedValue} onValueChange={onChange}>
      <SelectTrigger
        id={id}
        className={cn("h-11 rounded-xl border-border bg-background w-full", className)}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Clock className="h-4 w-4 text-primary shrink-0" />
          <SelectValue placeholder={placeholder} />
        </div>
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {TIME_OPTIONS.map((slot) => (
          <SelectItem key={slot.value} value={slot.value}>
            {slot.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default TimeSelectField;
