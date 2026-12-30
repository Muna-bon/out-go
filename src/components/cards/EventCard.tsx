import { Link } from "react-router-dom";
import { Calendar, Clock, MapPin, Users, ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatMoney, getPlatformFeeConfig } from "@/lib/payments";
import { formatTimeDisplay } from "@/components/ui/time-select-field";

export interface EventCardProps {
  id: string;
  title: string;
  description: string;
  category: string;
  image: string;
  location: string;
  date: string;
  time: string;
  capacity?: number;
  registered?: number;
  price?: number;
  currency?: "NGN" | "USD";
  organizer: string;
  featured?: boolean;
}

const EventCard = ({
  id,
  title,
  description,
  category,
  image,
  location,
  date,
  time,
  capacity,
  registered = 0,
  price = 0,
  currency,
  organizer,
  featured = false,
}: EventCardProps) => {
  const spotsLeft = typeof capacity === "number" ? Math.max(0, capacity - registered) : null;
  const displayCurrency = currency || getPlatformFeeConfig().currency;
  const numericPrice = Number(price) || 0;

  return (
    <article className="group flex flex-col bg-white rounded-2xl border border-slate-200/90 overflow-hidden hover:border-slate-300 hover:shadow-md transition-all duration-200 min-w-0">
      <Link to={`/activity/${id}`} className="relative aspect-[16/10] bg-slate-100 overflow-hidden block">
        <img
          src={image}
          alt={title}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <Badge className="bg-white/95 text-slate-900 border-0 shadow-sm text-[11px] font-medium">
            {category}
          </Badge>
          {featured && (
            <Badge className="bg-blue-600 text-white border-0 shadow-sm text-[11px]">
              Featured
            </Badge>
          )}
        </div>
        <div className="absolute bottom-3 right-3">
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-950/85 backdrop-blur-sm text-white text-xs font-semibold tabular-nums">
            {numericPrice > 0 ? formatMoney(numericPrice, displayCurrency) : "Free"}
          </span>
        </div>
      </Link>

      <div className="flex flex-col flex-1 p-5 gap-3.5 min-w-0">
        <div className="min-w-0 space-y-1.5">
          <Link
            to={`/activity/${id}`}
            className="block font-semibold text-base text-slate-950 hover:text-blue-600 transition-colors line-clamp-2"
          >
            {title}
          </Link>
          {description && (
            <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
              {description}
            </p>
          )}
        </div>

        <div className="space-y-1.5 text-xs text-slate-500">
          <div className="flex items-center gap-1.5 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="truncate">{location}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>{date}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>{formatTimeDisplay(time)}</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>
              {registered} joined
              {spotsLeft !== null ? ` · ${spotsLeft} spots left` : ""}
            </span>
          </div>
        </div>

        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500 truncate">Hosted by {organizer}</span>
          <Button
            asChild
            size="sm"
            className="h-8 bg-slate-900 hover:bg-blue-600 text-white rounded-lg text-xs font-medium shrink-0 transition-colors"
          >
            <Link to={`/activity/${id}`}>
              {numericPrice > 0 ? "Book Spot" : "Join Event"}
              <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
};

export default EventCard;
