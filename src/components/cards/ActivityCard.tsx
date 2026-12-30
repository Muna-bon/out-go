import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { MapPin, Calendar, Users, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatMoney, getPlatformFeeConfig } from "@/lib/payments";
import { formatTimeDisplay } from "@/components/ui/time-select-field";

export interface ActivityCardProps {
  id: string;
  title: string;
  category: string;
  image: string;
  location: string;
  date: string;
  time: string;
  participants: number;
  maxParticipants?: number;
  organizer: string;
  organizerAvatar?: string;
  price?: number;
  currency?: "NGN" | "USD";
}

const categoryColors: Record<string, string> = {
  walking: "bg-blue-50 text-blue-700 border-blue-200",
  fitness: "bg-slate-100 text-slate-800 border-slate-200",
  hiking: "bg-emerald-50 text-emerald-700 border-emerald-200",
  camping: "bg-amber-50 text-amber-800 border-amber-200",
  wellness: "bg-indigo-50 text-indigo-700 border-indigo-200",
  gym: "bg-slate-100 text-slate-800 border-slate-200",
  sightseeing: "bg-sky-50 text-sky-700 border-sky-200",
};

const ActivityCard = ({
  id,
  title,
  category,
  image,
  location,
  date,
  time,
  participants,
  maxParticipants,
  organizer,
  price = 0,
  currency,
}: ActivityCardProps) => {
  const categoryKey = category.toLowerCase().split(" ")[0];
  const colorClass = categoryColors[categoryKey] || "bg-slate-100 text-slate-800 border-slate-200";
  const displayCurrency = currency || getPlatformFeeConfig().currency;
  const numericPrice = Number(price) || 0;

  return (
    <Link to={`/activity/${id}`} className="block h-full">
      <motion.article
        whileHover={{ y: -3 }}
        transition={{ duration: 0.18 }}
        className="h-full flex flex-col bg-white rounded-2xl border border-slate-200/90 overflow-hidden group hover:border-slate-300 hover:shadow-md transition-all min-w-0"
      >
        {/* Image */}
        <div className="relative h-48 overflow-hidden bg-slate-100">
          <img
            src={image}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
          <Badge className={`absolute top-3 left-3 ${colorClass} border shadow-sm text-[11px] font-medium`}>
            {category}
          </Badge>
          <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-slate-950/85 text-white text-xs font-semibold tabular-nums">
            {numericPrice > 0 ? formatMoney(numericPrice, displayCurrency) : "Free"}
          </span>
        </div>

        {/* Content */}
        <div className="p-5 flex flex-col flex-1 min-w-0">
          <h3 className="font-semibold text-base text-slate-950 mb-3 line-clamp-2 group-hover:text-blue-600 transition-colors">
            {title}
          </h3>

          <div className="space-y-1.5 mb-4 text-xs text-slate-500">
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="h-3.5 w-3.5 text-blue-600 shrink-0" />
              <span className="truncate">{location}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <span>{date}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <span>{formatTimeDisplay(time)}</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-blue-600 shrink-0" />
              <span>
                {participants}
                {maxParticipants ? `/${maxParticipants}` : ""} joined
              </span>
            </div>
          </div>

          <div className="mt-auto flex items-center justify-between pt-3 border-t border-slate-100 gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-full bg-slate-900 flex items-center justify-center text-white text-xs font-semibold shrink-0">
                {organizer.charAt(0).toUpperCase()}
              </div>
              <span className="text-xs font-medium text-slate-700 truncate">{organizer}</span>
            </div>
            <span className="text-xs font-medium text-blue-600 shrink-0">Details →</span>
          </div>
        </div>
      </motion.article>
    </Link>
  );
};

export default ActivityCard;
