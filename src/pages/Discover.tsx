import { useState, useMemo, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { MapPin, Grid, List, RefreshCw, X, Plus, Loader2 } from "lucide-react";
import { Footprints, Dumbbell, Mountain, Tent, Heart, Building2, Camera } from "lucide-react";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import SearchBar from "@/components/ui/search-bar";
import { DatePickerField } from "@/components/ui/date-picker-field";
import ActivityCard, { type ActivityCardProps } from "@/components/cards/ActivityCard";
import { useUserLocation } from "@/context/LocationContext";
import { supabase } from "@/integrations/supabase/client";
import yogaImage from "@/assets/activity-yoga.jpg";
import runningImage from "@/assets/activity-running.jpg";
import campingImage from "@/assets/activity-camping.jpg";
import gymImage from "@/assets/activity-gym.jpg";

const categories = [
  { name: "All", icon: Grid },
  { name: "Walking", icon: Footprints },
  { name: "Fitness", icon: Dumbbell },
  { name: "Hiking", icon: Mountain },
  { name: "Camping", icon: Tent },
  { name: "Wellness", icon: Heart },
  { name: "Gym", icon: Building2 },
  { name: "Sightseeing", icon: Camera },
];

const categoryDefaultImg = (cat?: string): string => {
  const c = (cat || "").toLowerCase();
  if (c.includes("yoga") || c.includes("wellness")) return yogaImage;
  if (c.includes("camp") || c.includes("hik")) return campingImage;
  if (c.includes("gym") || c.includes("fit")) return gymImage;
  return runningImage;
};

const curatedShowcaseActivities: ActivityCardProps[] = [
  {
    id: "1",
    title: "Sunrise Park Flow & Mindfulness",
    category: "Wellness",
    image: yogaImage,
    location: "Central Park Trails",
    date: "Every Saturday",
    time: "6:30 AM",
    participants: 18,
    maxParticipants: 25,
    organizer: "Wellness Collective",
    price: 0,
  },
  {
    id: "2",
    title: "Morning Pace Group Run Club",
    category: "Walking & Jogging",
    image: runningImage,
    location: "City Waterfront Route",
    date: "Tue & Thu",
    time: "7:00 AM",
    participants: 14,
    maxParticipants: 20,
    organizer: "OutGo Run Club",
    price: 0,
  },
  {
    id: "3",
    title: "Weekend Trail & Outdoor Retreat",
    category: "Camping",
    image: campingImage,
    location: "Highland Valley Reserve",
    date: "Weekends",
    time: "8:00 AM",
    participants: 10,
    maxParticipants: 14,
    organizer: "Trailhead Crew",
    price: 5000,
  },
  {
    id: "4",
    title: "Full-Body Group HIIT Session",
    category: "Fitness",
    image: gymImage,
    location: "Partner Studios Downtown",
    date: "Weekdays",
    time: "5:30 PM",
    participants: 15,
    maxParticipants: 20,
    organizer: "Strength Lab",
    price: 3500,
  },
];

const Discover = () => {
  const { location: userCity, isLocating, detectLocation } = useUserLocation();
  const [searchParams] = useSearchParams();
  const urlQuery = searchParams.get("q") || "";
  const urlLocation = searchParams.get("location") || "";
  const urlCategory = searchParams.get("category") || "";
  const urlDate = searchParams.get("date") || "";

  const [activeCategory, setActiveCategory] = useState(
    urlCategory
      ? categories.find((c) => c.name.toLowerCase() === urlCategory.toLowerCase())?.name || "All"
      : "All"
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortBy, setSortBy] = useState("relevance");
  const [localQuery, setLocalQuery] = useState(urlQuery);
  const [localLocation, setLocalLocation] = useState(urlLocation);
  const [localDate, setLocalDate] = useState(urlDate);
  const [activities, setActivities] = useState<ActivityCardProps[]>(curatedShowcaseActivities);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const loadActivities = async () => {
      setLoading(true);
      const merged = new Map<string, ActivityCardProps>();

      const { data: dbEvents } = await supabase
        .from("events")
        .select("*")
        .order("created_at", { ascending: false });

      if (Array.isArray(dbEvents)) {
        dbEvents.forEach((ev: any) => {
          merged.set(ev.id, {
            id: ev.id,
            title: ev.title,
            category: ev.category || "Fitness",
            image: ev.image_url || categoryDefaultImg(ev.category),
            location: ev.location || "Local Venue",
            date: ev.date || "Upcoming",
            time: ev.time || "TBD",
            participants: Number(ev.registered) || 1,
            maxParticipants: Number(ev.capacity) || 25,
            organizer: ev.organizer || "OutGo Host",
            price: Number(ev.price) || 0,
          });
        });
      }

      try {
        const stored = JSON.parse(localStorage.getItem("outgo_user_created_activities") || "[]");
        if (Array.isArray(stored)) {
          stored.forEach((a: any) => {
            if (a?.id && !merged.has(a.id)) {
              merged.set(a.id, {
                id: a.id,
                title: a.title,
                category: a.category || "Fitness",
                image: a.image || categoryDefaultImg(a.category),
                location: a.location || "Local Venue",
                date: a.date || "Upcoming",
                time: a.time || "TBD",
                participants: Number(a.participants) || 1,
                maxParticipants: Number(a.maxParticipants) || 20,
                organizer: a.organizer?.name || "OutGo Host",
                price: Number(a.price) || 0,
              });
            }
          });
        }
      } catch {
        // Ignore storage read error
      }

      curatedShowcaseActivities.forEach((a) => {
        if (!merged.has(a.id)) merged.set(a.id, a);
      });

      if (mounted) {
        setActivities(Array.from(merged.values()));
        setLoading(false);
      }
    };

    loadActivities();
    return () => {
      mounted = false;
    };
  }, []);

  const filteredActivities = useMemo(() => {
    let result = activities;

    if (activeCategory !== "All") {
      result = result.filter((a) =>
        a.category.toLowerCase().includes(activeCategory.toLowerCase())
      );
    }

    const q = localQuery || urlQuery;
    if (q) {
      const lower = q.toLowerCase();
      result = result.filter(
        (a) =>
          a.title.toLowerCase().includes(lower) ||
          a.category.toLowerCase().includes(lower) ||
          a.organizer.toLowerCase().includes(lower) ||
          a.location.toLowerCase().includes(lower)
      );
    }

    const loc = localLocation || urlLocation;
    if (loc) {
      const lower = loc.toLowerCase();
      result = result.filter((a) => a.location.toLowerCase().includes(lower));
    }

    const activeDate = localDate || urlDate;
    if (activeDate) {
      result = result.filter((a) => a.date === activeDate);
    }

    if (sortBy === "date") {
      result = [...result].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    } else if (sortBy === "popularity") {
      result = [...result].sort((a, b) => b.participants - a.participants);
    }

    return result;
  }, [activities, activeCategory, localQuery, urlQuery, localLocation, urlLocation, localDate, urlDate, sortBy]);

  const handleInPageSearch = (query: string, location: string, date: string) => {
    setLocalQuery(query);
    setLocalLocation(location);
    setLocalDate(date);
  };

  return (
    <Layout>
      {/* Header */}
      <section className="py-10 sm:py-14 bg-muted/30 border-b border-border/70">
        <div className="container-app space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h1 className="text-2xl sm:text-4xl font-semibold text-foreground">
                Discover Activities
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
                Browse live community sessions, runs, hikes, and studio workouts near you.
              </p>
            </div>
            <Button asChild className="rounded-xl w-full sm:w-fit shrink-0 h-11">
              <Link to="/create">
                <Plus className="w-4 h-4 mr-1.5" />
                Create Activity
              </Link>
            </Button>
          </div>

          <SearchBar onSearch={(q, loc, dt) => handleInPageSearch(q, loc, dt)} />
        </div>
      </section>

      {/* Filters (Fully wrapped on mobile — 0px horizontal overflow) */}
      <section className="py-4 border-b border-border bg-background/95 backdrop-blur-md sticky top-16 lg:top-20 z-30">
        <div className="container-app space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <Button
                key={cat.name}
                variant={activeCategory === cat.name ? "default" : "ghost"}
                size="sm"
                onClick={() => setActiveCategory(cat.name)}
                className="gap-1.5 rounded-lg text-xs sm:text-sm h-8 sm:h-9 px-2.5 sm:px-3"
              >
                <cat.icon className="h-3.5 w-3.5 shrink-0" />
                <span>{cat.name}</span>
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 border-t border-border/50">
            <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs bg-muted/60 px-2.5 py-1.5 rounded-lg border border-border min-w-0 max-w-full">
                <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                <span className="font-medium text-foreground truncate max-w-[140px] sm:max-w-[200px]">
                  {localLocation || urlLocation || userCity || "All locations"}
                </span>
                {(localLocation || urlLocation) && (
                  <button
                    type="button"
                    onClick={() => setLocalLocation("")}
                    className="ml-1 text-muted-foreground hover:text-foreground"
                    title="Clear location filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const detected = await detectLocation(false);
                    if (detected) setLocalLocation(detected);
                  }}
                  disabled={isLocating}
                  className="ml-1 text-primary hover:underline flex items-center gap-1 font-medium disabled:opacity-50 shrink-0"
                  title="Auto-detect current location"
                >
                  <RefreshCw className={`h-3 w-3 ${isLocating ? "animate-spin" : ""}`} />
                  <span>{isLocating ? "..." : "Detect"}</span>
                </button>
              </div>

              <DatePickerField
                value={localDate}
                onChange={setLocalDate}
                clearable
                placeholder="Any date"
                className="w-full sm:w-44"
                buttonClassName="h-8 text-xs rounded-lg bg-background"
              />
            </div>

            <div className="flex items-center border border-border rounded-lg bg-background shrink-0">
              <Button
                variant={viewMode === "grid" ? "secondary" : "ghost"}
                size="icon"
                className="h-8 w-8 rounded-r-none"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
              >
                <Grid className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === "list" ? "secondary" : "ghost"}
                size="icon"
                className="h-8 w-8 rounded-l-none"
                onClick={() => setViewMode("list")}
                aria-label="List view"
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Results */}
      <section className="py-8 sm:py-12">
        <div className="container-app">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <p className="text-sm text-muted-foreground">
              Showing <span className="font-semibold text-foreground">{filteredActivities.length}</span> activities
            </p>
            <select
              className="bg-background border border-border rounded-xl px-3.5 py-2 text-sm text-foreground w-full sm:w-auto"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="relevance">Sort by: Relevance</option>
              <option value="date">Sort by: Date</option>
              <option value="popularity">Sort by: Popularity</option>
            </select>
          </div>

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <p className="text-sm font-medium">Loading live activities...</p>
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className={`grid gap-6 ${
                viewMode === "grid" ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" : "grid-cols-1"
              }`}
            >
              {filteredActivities.map((activity, index) => (
                <motion.div
                  key={activity.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.04, 0.25) }}
                  className="min-w-0"
                >
                  <ActivityCard {...activity} />
                </motion.div>
              ))}
            </motion.div>
          )}

          {!loading && filteredActivities.length === 0 && (
            <div className="text-center py-16 bg-card rounded-2xl border border-border p-8">
              <p className="text-muted-foreground text-base">No activities found matching your filters.</p>
              <Button
                variant="outline"
                className="mt-4 rounded-xl"
                onClick={() => {
                  setActiveCategory("All");
                  setLocalQuery("");
                  setLocalLocation("");
                  setLocalDate("");
                }}
              >
                Clear All Filters
              </Button>
            </div>
          )}
        </div>
      </section>
    </Layout>
  );
};

export default Discover;
