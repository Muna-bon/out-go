import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import EventCard, { type EventCardProps } from "@/components/cards/EventCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePickerField } from "@/components/ui/date-picker-field";
import { supabase } from "@/integrations/supabase/client";
import { Calendar, Loader2, Plus, Search } from "lucide-react";
import yogaImage from "@/assets/activity-yoga.jpg";
import runningImage from "@/assets/activity-running.jpg";
import campingImage from "@/assets/activity-camping.jpg";
import gymImage from "@/assets/activity-gym.jpg";

const categoryDefaultImg = (cat?: string): string => {
  const c = (cat || "").toLowerCase();
  if (c.includes("yoga") || c.includes("wellness")) return yogaImage;
  if (c.includes("camp") || c.includes("hik")) return campingImage;
  if (c.includes("gym") || c.includes("fit")) return gymImage;
  return runningImage;
};

const CURATED_EVENTS: EventCardProps[] = [
  {
    id: "1",
    title: "Sunrise Park Flow & Mindfulness",
    description: "Start your weekend with an invigorating sunrise yoga & mobility session. All-levels outdoor flow.",
    category: "Wellness",
    image: yogaImage,
    location: "Central Park Trails",
    date: "Every Saturday",
    time: "6:30 AM",
    capacity: 25,
    registered: 18,
    price: 0,
    organizer: "Wellness Collective",
    featured: true,
  },
  {
    id: "2",
    title: "Morning Pace Group Run Club",
    description: "Join our supportive running & brisk walking club with pace groups for beginners through tempo runners.",
    category: "Walking & Jogging",
    image: runningImage,
    location: "City Waterfront Route",
    date: "Tue & Thu",
    time: "7:00 AM",
    capacity: 20,
    registered: 14,
    price: 0,
    organizer: "OutGo Run Club",
  },
  {
    id: "3",
    title: "Weekend Trail & Outdoor Retreat",
    description: "Guided day hike and outdoor wilderness camp skills experience with group refreshments and trail routes.",
    category: "Camping",
    image: campingImage,
    location: "Highland Valley Reserve",
    date: "Weekends",
    time: "8:00 AM",
    capacity: 14,
    registered: 10,
    price: 5000,
    organizer: "Trailhead Crew",
    featured: true,
  },
  {
    id: "4",
    title: "Full-Body Group HIIT Session",
    description: "High-energy coach-led interval training focused on functional strength, cardio, and group accountability.",
    category: "Fitness",
    image: gymImage,
    location: "Partner Studios Downtown",
    date: "Weekdays",
    time: "5:30 PM",
    capacity: 20,
    registered: 15,
    price: 3500,
    organizer: "Strength Lab",
  },
];

export default function Events() {
  const [liveEvents, setLiveEvents] = useState<EventCardProps[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [priceFilter, setPriceFilter] = useState("all");

  useEffect(() => {
    let mounted = true;
    const loadEvents = async () => {
      setLoading(true);
      const collected = new Map<string, EventCardProps>();

      // 1. Live Postgres events (highest priority)
      const { data: dbEvents } = await supabase
        .from("events")
        .select("*")
        .order("created_at", { ascending: false });

      if (Array.isArray(dbEvents)) {
        dbEvents.forEach((ev: any) => {
          collected.set(ev.id, {
            id: ev.id,
            title: ev.title,
            description: ev.description || "Community-led activity on OutGo.",
            category: ev.category || "Fitness",
            image: ev.image_url || categoryDefaultImg(ev.category),
            location: ev.location || "Local Venue",
            date: ev.date || "Upcoming",
            time: ev.time || "TBD",
            capacity: Number(ev.capacity) || 25,
            registered: Number(ev.registered) || 1,
            price: Number(ev.price) || 0,
            organizer: ev.organizer || "OutGo Host",
            featured: Boolean(ev.featured),
          });
        });
      }

      // 2. User-created local drafts/activities
      try {
        const localRaw = localStorage.getItem("outgo_user_created_activities");
        const localList = localRaw ? JSON.parse(localRaw) : [];
        if (Array.isArray(localList)) {
          localList.forEach((a: any) => {
            if (a?.id && !collected.has(a.id)) {
              collected.set(a.id, {
                id: a.id,
                title: a.title,
                description: a.description || "Member-hosted OutGo activity.",
                category: a.category || "Fitness",
                image: a.image || categoryDefaultImg(a.category),
                location: a.location || "Local Venue",
                date: a.date || "Upcoming",
                time: a.time || "TBD",
                capacity: Number(a.maxParticipants) || 20,
                registered: Number(a.participants) || 1,
                price: Number(a.price) || 0,
                organizer: a.organizer?.name || "OutGo Host",
              });
            }
          });
        }
      } catch {
        // Ignore storage read error
      }

      // 3. Curated showcase events (matching ActivityDetail routes)
      CURATED_EVENTS.forEach((ev) => {
        if (!collected.has(ev.id)) {
          collected.set(ev.id, ev);
        }
      });

      if (mounted) {
        setLiveEvents(Array.from(collected.values()));
        setLoading(false);
      }
    };

    loadEvents();
    return () => {
      mounted = false;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    liveEvents.forEach((e) => {
      if (e.category) set.add(e.category);
    });
    return Array.from(set).sort();
  }, [liveEvents]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return liveEvents.filter((ev) => {
      const matchesQuery =
        !q ||
        ev.title.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q) ||
        ev.organizer.toLowerCase().includes(q);
      const matchesCat =
        categoryFilter === "all" ||
        ev.category.toLowerCase().includes(categoryFilter.toLowerCase());
      const matchesDate = !dateFilter || ev.date === dateFilter;
      const matchesPrice =
        priceFilter === "all" ||
        (priceFilter === "free" && (ev.price || 0) <= 0) ||
        (priceFilter === "paid" && (ev.price || 0) > 0);
      return matchesQuery && matchesCat && matchesDate && matchesPrice;
    });
  }, [liveEvents, searchQuery, categoryFilter, dateFilter, priceFilter]);

  return (
    <Layout>
      <div className="bg-slate-50/70 min-h-screen py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto w-full space-y-8">
          {/* Header */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-600">
                <Calendar className="w-4 h-4" />
                Live Community Events
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                Upcoming sessions, runs & group workouts
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Reserve spots at community-led workouts, outdoor hikes, and paid specialty sessions with transparent pricing.
              </p>
            </div>

            <Button asChild className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl shrink-0">
              <Link to="/create">
                <Plus className="w-4 h-4 mr-1.5" />
                Host an Event
              </Link>
            </Button>
          </section>

          {/* Filter Bar */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-4 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search events by title, host, or location..."
                className="pl-10 bg-white border-slate-200 rounded-xl h-11"
              />
            </div>

            <div className="lg:col-span-3">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="bg-white border-slate-200 rounded-xl h-11">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="lg:col-span-3">
              <DatePickerField
                value={dateFilter}
                onChange={setDateFilter}
                clearable
                placeholder="Filter by date"
                buttonClassName="h-11 bg-white border-slate-200 rounded-xl"
              />
            </div>

            <div className="lg:col-span-2">
              <Select value={priceFilter} onValueChange={setPriceFilter}>
                <SelectTrigger className="bg-white border-slate-200 rounded-xl h-11">
                  <SelectValue placeholder="All Pricing" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Free & Paid</SelectItem>
                  <SelectItem value="free">Free Only</SelectItem>
                  <SelectItem value="paid">Paid Tickets</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </section>

          {/* Grid */}
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
              <p className="text-sm font-medium">Loading live events...</p>
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4">
              <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <h2 className="text-lg font-semibold text-slate-950">No events match your filters</h2>
                <p className="text-sm text-slate-500">
                  Reset your filters or host the next local activity yourself.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearchQuery("");
                  setCategoryFilter("all");
                  setDateFilter("");
                  setPriceFilter("all");
                }}
                className="rounded-xl"
              >
                Reset Filters
              </Button>
            </div>
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredEvents.map((ev) => (
                <EventCard key={ev.id} {...ev} />
              ))}
            </section>
          )}
        </div>
      </div>
    </Layout>
  );
}
