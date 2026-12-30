import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Search, MapPin, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePickerField } from "@/components/ui/date-picker-field";
import { useUserLocation } from "@/context/LocationContext";

interface SearchBarProps {
  variant?: "default" | "hero";
  onSearch?: (query: string, location: string, date: string) => void;
}

const SearchBar = ({ variant = "default", onSearch }: SearchBarProps) => {
  const isHero = variant === "hero";
  const navigate = useNavigate();
  const { location: detectedLocation, isLocating, detectLocation } = useUserLocation();
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState(detectedLocation || "");
  const [date, setDate] = useState("");

  useEffect(() => {
    if (detectedLocation && detectedLocation !== "Detecting location..." && !location) {
      setLocation(detectedLocation);
    }
  }, [detectedLocation, location]);

  const handleDetectGPS = async () => {
    const loc = await detectLocation(false);
    if (loc) {
      setLocation(loc);
    }
  };

  const handleSearch = () => {
    if (onSearch) {
      onSearch(query, location, date);
      return;
    }
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (location) params.set("location", location);
    if (date) params.set("date", date);
    navigate(`/discover?${params.toString()}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSearch();
  };

  return (
    <div
      className={`w-full max-w-full flex flex-col lg:flex-row gap-3 ${
        isHero
          ? "bg-background/95 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-border/80 shadow-elevated"
          : "bg-card p-3.5 sm:p-4 rounded-2xl border border-border shadow-card"
      }`}
    >
      <div className="flex-1 min-w-0 relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          placeholder="Search activities, events, or gyms..."
          className="pl-10 border-border/60 bg-muted/40 h-11 rounded-xl w-full"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center gap-2.5 w-full lg:w-auto min-w-0">
        <div className="relative min-w-0 lg:w-48">
          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="City or location"
            className="pl-9 pr-9 border-border/60 bg-muted/40 h-11 rounded-xl w-full"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button
            type="button"
            onClick={handleDetectGPS}
            disabled={isLocating}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-primary transition-colors disabled:opacity-50"
            title="Auto-detect current location"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLocating ? "animate-spin text-primary" : ""}`} />
          </button>
        </div>

        <DatePickerField
          value={date}
          onChange={setDate}
          placeholder="Select date"
          clearable
          className="min-w-0 lg:w-44"
          buttonClassName="h-11 border-border/60 bg-muted/40 rounded-xl"
        />

        <Button
          type="button"
          size="lg"
          className="h-11 px-6 rounded-xl w-full sm:col-span-2 lg:col-span-1 lg:w-auto shrink-0 font-medium"
          onClick={handleSearch}
        >
          Search
        </Button>
      </div>
    </div>
  );
};

export default SearchBar;
