import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Bike,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  Compass,
  Dumbbell,
  Footprints,
  Heart,
  Mountain,
  ShieldCheck,
  Tent,
} from "lucide-react";
import Layout from "@/components/layout/Layout";
import ActivityCard, { type ActivityCardProps } from "@/components/cards/ActivityCard";
import { Button } from "@/components/ui/button";
import { useAdminStatus } from "@/hooks/useAdminStatus";
import { supabase } from "@/integrations/supabase/client";
import heroHiking from "@/assets/hero-hiking.jpg";
import yogaImage from "@/assets/activity-yoga.jpg";
import runningImage from "@/assets/activity-running.jpg";
import campingImage from "@/assets/activity-camping.jpg";
import gymImage from "@/assets/activity-gym.jpg";

const categoryItems = [
  { name: "Walking & Jogging", slug: "walking-jogging", subtitle: "Pace runs & morning walks", icon: Footprints },
  { name: "Fitness & HIIT", slug: "fitness-workouts", subtitle: "Group conditioning & strength", icon: Dumbbell },
  { name: "Trail Hiking", slug: "hiking", subtitle: "Scenic routes & elevation climbs", icon: Mountain },
  { name: "Camping Trips", slug: "camping", subtitle: "Weekend basecamp & outdoors", icon: Tent },
  { name: "Yoga & Wellness", slug: "wellness-programs", subtitle: "Mobility, breathwork & recovery", icon: Heart },
  { name: "Partner Gyms", slug: "gym-programs", subtitle: "Verified athletic facilities", icon: Building2 },
  { name: "Road Cycling", slug: "cycling", subtitle: "Weekend pelotons & spin", icon: Bike },
  { name: "City Walks", slug: "sightseeing", subtitle: "Architectural & photo routes", icon: Camera },
];

const featuredFallback: ActivityCardProps[] = [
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

const categoryDefaultImg = (cat?: string): string => {
  const c = (cat || "").toLowerCase();
  if (c.includes("yoga") || c.includes("wellness")) return yogaImage;
  if (c.includes("camp") || c.includes("hik")) return campingImage;
  if (c.includes("gym") || c.includes("fit")) return gymImage;
  return runningImage;
};

export default function Index() {
  const { user, isLoading } = useAdminStatus();
  const [featuredActivities, setFeaturedActivities] = useState<ActivityCardProps[]>(featuredFallback);

  useEffect(() => {
    let mounted = true;
    const loadFeatured = async () => {
      const { data } = await supabase
        .from("events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(4);

      if (!mounted || !Array.isArray(data) || data.length === 0) return;

      const dbMapped: ActivityCardProps[] = data.map((ev: any) => ({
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
      }));

      const merged = [...dbMapped, ...featuredFallback].slice(0, 4);
      if (mounted) setFeaturedActivities(merged);
    };

    loadFeatured();
    return () => {
      mounted = false;
    };
  }, []);

  const isSignedIn = !isLoading && Boolean(user);

  return (
    <Layout>
      {/* Editorial Hero */}
      <section className="relative bg-white border-b border-slate-200/80 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Hero Copy */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold tracking-wide text-slate-700">
                <Compass className="w-3.5 h-3.5 text-blue-600" />
                <span>Curated Movement · Studios · Community</span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold tracking-tight text-slate-950 leading-[1.08]">
                Move more.{" "}
                <span className="text-blue-600">Train in spaces built for consistency.</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                OutGo brings together group outdoor sessions, verified gyms and studios, and safety-protected accountability — all in one structured platform.
              </p>

              {/* Auth-respecting primary CTAs (No Find-Partner exposure on logged-out view) */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isSignedIn ? (
                  <>
                    <Button
                      asChild
                      size="lg"
                      className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-6 h-12 text-sm font-semibold shadow-sm"
                    >
                      <Link to="/discover">
                        Explore Live Activities
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Link>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      size="lg"
                      className="border-slate-300 text-slate-900 hover:bg-slate-50 rounded-xl px-6 h-12 text-sm font-semibold"
                    >
                      <Link to="/vendors">Browse Partner Gyms</Link>
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      asChild
                      size="lg"
                      className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-6 h-12 text-sm font-semibold shadow-sm"
                    >
                      <Link to="/signup">
                        Create Free Account
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Link>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      size="lg"
                      className="border-slate-300 text-slate-900 hover:bg-slate-50 rounded-xl px-6 h-12 text-sm font-semibold"
                    >
                      <Link to="/events">View Public Events</Link>
                    </Button>
                  </>
                )}
              </div>

              {/* Clean Trust Indicators */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-100">
                <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                  <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Verified profiles & safety moderation</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                  <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Direct studio memberships</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Location-aware discovery</span>
                </div>
              </div>
            </motion.div>

            {/* Right Framed Photography (Clean, zero floating fake user previews) */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="lg:col-span-6"
            >
              <div className="grid grid-cols-12 gap-3 sm:gap-4 items-stretch">
                <div className="col-span-8 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/4.4] sm:aspect-[4/4.2]">
                  <img
                    src={heroHiking}
                    alt="Group hiking outdoor trail"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="col-span-4 flex flex-col gap-3 sm:gap-4">
                  <div className="flex-1 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                    <img
                      src={gymImage}
                      alt="Studio strength training"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="rounded-2xl bg-slate-950 text-white p-4 sm:p-5 flex flex-col justify-between">
                    <span className="text-[11px] uppercase tracking-wider text-blue-300 font-semibold">
                      OutGo Network
                    </span>
                    <p className="text-xs sm:text-sm font-medium leading-snug text-slate-200 mt-2">
                      Local trails, group runs, and vetted studio memberships in one place.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Disciplines & Categories Index */}
      <section className="py-14 sm:py-20 bg-slate-50/70 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                Disciplines
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                Browse by how you move
              </h2>
            </div>
            <Link
              to="/discover"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:text-blue-600 transition-colors"
            >
              View full directory
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {categoryItems.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.slug}
                  to={`/category/${cat.slug}`}
                  className="group bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 hover:border-blue-600/50 hover:shadow-sm transition-all min-w-0"
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-100 group-hover:bg-blue-50 flex items-center justify-center mb-3.5 transition-colors">
                    <Icon className="w-5 h-5 text-slate-700 group-hover:text-blue-600 transition-colors" />
                  </div>
                  <h3 className="font-semibold text-sm sm:text-base text-slate-950 truncate">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-1">{cat.subtitle}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Experiences */}
      <section className="py-14 sm:py-20 bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                Upcoming Sessions
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                Featured local experiences
              </h2>
            </div>
            <Link
              to="/events"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:text-blue-600 transition-colors"
            >
              See all events
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {featuredActivities.map((activity) => (
              <ActivityCard key={activity.id} {...activity} />
            ))}
          </div>
        </div>
      </section>

      {/* Two-Sided Platform Value: Hosts & Partner Studios */}
      <section className="py-14 sm:py-20 bg-slate-50/70 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Built For Communities & Venues
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
              One platform to organize, book, and grow
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-blue-600" />
                </div>
                <h3 className="text-xl font-bold text-slate-950">Host Activities & Group Runs</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Publish free community meetups or ticketed training sessions. Track RSVPs, participant messages, and automatic checkout payouts directly from your dashboard.
                </p>
              </div>
              <div>
                <Button asChild variant="outline" className="rounded-xl border-slate-300">
                  <Link to={isSignedIn ? "/create" : "/signup"}>
                    {isSignedIn ? "Create an Activity" : "Sign Up to Host"}
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Link>
                </Button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-slate-900" />
                </div>
                <h3 className="text-xl font-bold text-slate-950">Partner Gyms & Studios</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  List your training studio or wellness club on OutGo. Receive incoming service inquiries, publish monthly memberships, and view transparent settlement breakdowns.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button asChild className="bg-slate-950 hover:bg-slate-800 text-white rounded-xl">
                  <Link to="/vendors">Explore Studios</Link>
                </Button>
                <Button asChild variant="outline" className="rounded-xl border-slate-300">
                  <Link to="/vendor-signup">Apply as a Partner</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-14 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                How OutGo Works
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                From signup to your first session
              </h2>
            </div>
            <Link
              to="/how-it-works"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:text-blue-600 transition-colors"
            >
              Read full guide
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                title: "Set up & verify your account",
                desc: "Confirm your email, detect your city accurately, and choose your preferred sports, pace, and schedule.",
              },
              {
                step: "02",
                title: "Discover sessions or partner gyms",
                desc: "Reserve spots at upcoming group events, join verified studio memberships, or connect inside member-only pairing once signed in.",
              },
              {
                step: "03",
                title: "Stay protected every step",
                desc: "Automated safety moderation, verified listings, and 1-click reporting keep every session and conversation respectful.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6 space-y-3"
              >
                <span className="inline-block font-mono text-xs font-semibold text-blue-600">
                  {item.step}
                </span>
                <h3 className="text-lg font-bold text-slate-950">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Minimalist Editorial CTA Banner */}
          <div className="rounded-3xl bg-slate-950 text-white p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Ready to get moving in your city?
              </h2>
              <p className="text-sm sm:text-base text-slate-300">
                Join free in under a minute, or list your studio to connect with local active members.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              {isSignedIn ? (
                <Button asChild size="lg" className="bg-blue-600 hover:bg-blue-500 text-white rounded-xl h-12 px-6 font-semibold">
                  <Link to="/discover">Open Discover Feed</Link>
                </Button>
              ) : (
                <>
                  <Button asChild size="lg" className="bg-blue-600 hover:bg-blue-500 text-white rounded-xl h-12 px-6 font-semibold">
                    <Link to="/signup">Get Started</Link>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="border-slate-700 bg-transparent text-white hover:bg-slate-900 rounded-xl h-12 px-6 font-semibold">
                    <Link to="/login">Sign In</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
}
