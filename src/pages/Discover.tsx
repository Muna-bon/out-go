import { useState, useMemo, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { MapPin, Grid, List, RefreshCw, X, Plus, Loader2 } from "lucide-react";
import { Footprints, Dumbbell, Mountain, Tent, Heart, Building2, Camera } from "lucide-react";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import SearchBar from "@/components/ui/search-bar";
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

  const [activeCategory, setActiveCategory] = useState(
    urlCategory
      ? categories.find((c) => c.name.toLowerCase() === urlCategory.toLowerCase())?.name || "All"
      : "All"
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortBy, setSortBy] = useState("relevance");
  const [localQuery, setLocalQuery] = useState(urlQuery);
  const [localLocation, setLocalLocation] = useState(urlLocation);
  const [activities, setActivities] = useState<ActivityCardProps[]>(curatedShowcaseActivities);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const loadActivities = async () => {
      setLoading(true);
      const merged = new Map<string, ActivityCardProps>();

      // 1. Live Postgres events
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

      // 2. LocalStorage user-created activities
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

      // 3. Showcase defaults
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

    if (sortBy === "date") {
      result = [...result].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    } else if (sortBy === "popularity") {
      result = [...result].sort((a, b) => b.participants - a.participants);
    }

    return result;
  }, [activities, activeCategory, localQuery, urlQuery, localLocation, urlLocation, sortBy]);

  const handleInPageSearch = (query: string, location: string) => {
    setLocalQuery(query);
    setLocalLocation(location);
  };

  return (
    <Layout>
      {/* Header */}
      <section className="py-10 sm:py-12 bg-slate-50 border-b border-slate-200/80">
        <div className="container-app">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-slate-950 mb-2">
                Discover Activities
              </h1>
              <p className="text-slate-600 text-sm sm:text-base max-w-2xl">
                Browse live community sessions, runs, hikes, and studio workouts near you.
              </p>
            </div>
            <Button asChild className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl w-fit shrink-0">
              <Link to="/create">
                <Plus className="w-4 h-4 mr-1.5" />
                Create Activity
              </Link>
            </Button>
          </div>

          <SearchBar onSearch={(q, loc) => handleInPageSearch(q, loc)} />
        </div>
      </section>

      {/* Filters */}
      <section className="py-4 border-b border-slate-200 sticky top-16 lg:top-20 bg-white/95 backdrop-blur-md z-30">
        <div className="container-app">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex gap-1.5 overflow-x-auto pb-1 lg:pb-0 scrollbar-hide">
              {categories.map((cat) => (
                <Button
                  key={cat.name}
                  variant={activeCategory === cat.name ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setActiveCategory(cat.name)}
                  className={`flex-shrink-0 gap-1.5 rounded-lg ${
                    activeCategory === cat.name ? "bg-slate-900 text-white hover:bg-slate-800" : ""
                  }`}
                >
                  <cat.icon className="h-3.5 w-3.5" />
                  {cat.name}
                </Button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200 max-w-full">
                <MapPin className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <span className="font-medium text-slate-900 truncate max-w-[140px]">
                  {localLocation || urlLocation || userCity || "All locations"}
                </span>
                {(localLocation || urlLocation) && (
                  <button
                    type="button"
                    onClick={() => setLocalLocation("")}
                    className="ml-1 text-slate-500 hover:text-slate-900"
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
                  className="ml-1 text-blue-600 hover:underline flex items-center gap-1 font-medium disabled:opacity-50"
                  title="Auto-detect current location"
                >
                  <RefreshCw className={`h-3 w-3 ${isLocating ? "animate-spin" : ""}`} />
                  {isLocating ? "..." : "Detect"}
                </button>
              </div>
              <div className="flex items-center border border-slate-200 rounded-lg bg-white">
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
        </div>
      </section>

      {/* Results */}
      <section className="py-8 sm:py-10 bg-slate-50/40">
        <div className="container-app">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <p className="text-sm text-slate-600">
              Showing <span className="font-semibold text-slate-950">{filteredActivities.length}</span> activities
            </p>
            <select
              className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="relevance">Sort by: Relevance</option>
              <option value="date">Sort by: Date</option>
              <option value="popularity">Sort by: Popularity</option>
            </select>
          </div>

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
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
            <div className="text-center py-20 bg-white rounded-2xl border border-slate-200 p-8">
              <p className="text-slate-600 text-base">No activities found matching your filters.</p>
              <Button
                variant="outline"
                className="mt-4 rounded-xl"
                onClick={() => {
                  setActiveCategory("All");
                  setLocalQuery("");
                  setLocalLocation("");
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
