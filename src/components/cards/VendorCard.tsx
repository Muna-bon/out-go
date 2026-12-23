import { Link } from "react-router-dom";
import { MapPin, Clock, ArrowUpRight, CheckCircle2, Dumbbell } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/payments";

export interface VendorCardProps {
  id: string;
  name?: string;
  businessName?: string;
  category?: string;
  businessType?: string;
  description?: string;
  city?: string;
  location?: string;
  address?: string;
  operatingHours?: string;
  services?: string[];
  membershipPrice?: number;
  currency?: "NGN" | "USD";
  image?: string;
  verified?: boolean;
  featured?: boolean;
  rating?: number;
}

export function VendorCard({
  id,
  name,
  businessName,
  category,
  businessType,
  description = "",
  city,
  location,
  address,
  operatingHours,
  services = [],
  membershipPrice,
  currency = "NGN",
  image,
  verified = false,
  featured = false,
}: VendorCardProps) {
  const displayName = businessName || name || "Partner Studio";
  const displayCategory = businessType || category || "Fitness & Wellness";
  const displayLocation = city || location || address || "Location flexible";
  const visibleServices = services.slice(0, 3);
  const extraCount = Math.max(0, services.length - 3);

  return (
    <article className="group flex flex-col bg-white rounded-2xl border border-slate-200/90 overflow-hidden hover:border-slate-300 hover:shadow-md transition-all duration-200 min-w-0">
      <Link to={`/vendors/${id}`} className="block relative aspect-[16/10] bg-slate-100 overflow-hidden">
        {image ? (
          <img
            src={image}
            alt={displayName}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 flex flex-col justify-between p-5 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-sm text-[11px] font-medium tracking-wide uppercase">
                {displayCategory}
              </span>
              {verified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[11px] font-medium">
                  <CheckCircle2 className="w-3 h-3" />
                  Verified
                </span>
              )}
            </div>
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-slate-300 uppercase tracking-wider font-medium">OutGo Partner</p>
                <h3 className="text-lg font-semibold tracking-tight truncate">{displayName}</h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <Dumbbell className="w-5 h-5 text-blue-200" />
              </div>
            </div>
          </div>
        )}

        {image && (
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
            <Badge className="bg-white/95 text-slate-900 border-0 shadow-sm font-medium text-[11px]">
              {displayCategory}
            </Badge>
            {featured && (
              <Badge className="bg-blue-600 text-white border-0 shadow-sm text-[11px]">
                Featured
              </Badge>
            )}
          </div>
        )}
      </Link>

      <div className="flex flex-col flex-1 p-5 gap-3.5 min-w-0">
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="min-w-0 flex-1">
            <Link
              to={`/vendors/${id}`}
              className="font-semibold text-base text-slate-950 hover:text-blue-600 transition-colors flex items-center gap-1.5 min-w-0"
            >
              <span className="truncate">{displayName}</span>
              {verified && (
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" aria-label="Verified partner" />
              )}
            </Link>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
              <span className="inline-flex items-center gap-1 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{displayLocation}</span>
              </span>
              {operatingHours && (
                <span className="inline-flex items-center gap-1 min-w-0">
                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{operatingHours}</span>
                </span>
              )}
            </div>
          </div>

          {typeof membershipPrice === "number" && membershipPrice > 0 && (
            <div className="text-right shrink-0">
              <p className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">From</p>
              <p className="text-sm font-semibold text-slate-950 tabular-nums">
                {formatMoney(membershipPrice, currency)}
                <span className="text-xs font-normal text-slate-500">/mo</span>
              </p>
            </div>
          )}
        </div>

        {description && (
          <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
            {description}
          </p>
        )}

        {visibleServices.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {visibleServices.map((service) => (
              <span
                key={service}
                className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium truncate max-w-[160px]"
              >
                {service}
              </span>
            ))}
            {extraCount > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-slate-50 text-slate-500 text-xs">
                +{extraCount} more
              </span>
            )}
          </div>
        )}

        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500 truncate">
            {address && address !== displayLocation ? address : "Instant booking & inquiries"}
          </span>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 rounded-lg border-slate-200 hover:border-blue-600 hover:text-blue-600 hover:bg-blue-50/50 text-xs font-medium shrink-0"
          >
            <Link to={`/vendors/${id}`}>
              View Studio
              <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

export default VendorCard;
