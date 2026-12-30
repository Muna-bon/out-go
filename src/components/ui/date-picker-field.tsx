import { useState } from "react";
import { format, parseISO, isValid } from "date-fns";
import { Calendar as CalendarIcon, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DatePickerFieldProps {
  id?: string;
  value?: string; // Expected ISO YYYY-MM-DD
  onChange: (isoDate: string) => void;
  placeholder?: string;
  minDate?: Date;
  clearable?: boolean;
  className?: string;
  buttonClassName?: string;
}

export function DatePickerField({
  id,
  value,
  onChange,
  placeholder = "Select date",
  minDate,
  clearable = false,
  className,
  buttonClassName,
}: DatePickerFieldProps) {
  const [open, setOpen] = useState(false);

  const selectedDate = (() => {
    if (!value) return undefined;
    try {
      const parsed = parseISO(value);
      return isValid(parsed) ? parsed : undefined;
    } catch {
      return undefined;
    }
  })();

  return (
    <div className={cn("relative w-full", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            className={cn(
              "w-full justify-start text-left font-normal h-11 rounded-xl border-border bg-background hover:bg-muted/40 px-3.5",
              !selectedDate && "text-muted-foreground",
              clearable && selectedDate && "pr-9",
              buttonClassName
            )}
          >
            <CalendarIcon className="mr-2.5 h-4 w-4 text-primary shrink-0" />
            <span className="truncate">
              {selectedDate ? format(selectedDate, "MMM d, yyyy") : placeholder}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0 rounded-2xl shadow-lg border-border z-50" align="start">
          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={(day) => {
              if (day) {
                onChange(format(day, "yyyy-MM-dd"));
                setOpen(false);
              }
            }}
            disabled={(date) => {
              if (!minDate) return false;
              const startOfMin = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate());
              return date < startOfMin;
            }}
            initialFocus
          />
        </PopoverContent>
      </Popover>

      {clearable && selectedDate && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onChange("");
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          aria-label="Clear selected date"
          title="Clear date"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export default DatePickerField;
