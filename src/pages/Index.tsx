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
  { name: "Walking & Running", slug: "walking-jogging", subtitle: "Pace clubs and morning routes", icon: Footprints },
  { name: "Strength & HIIT", slug: "fitness-workouts", subtitle: "Group conditioning sessions", icon: Dumbbell },
  { name: "Trail Hiking", slug: "hiking", subtitle: "Scenic routes and climbs", icon: Mountain },
  { name: "Camping", slug: "camping", subtitle: "Weekend outdoor trips", icon: Tent },
  { name: "Yoga & Recovery", slug: "wellness-programs", subtitle: "Mobility and breathwork", icon: Heart },
  { name: "Partner Gyms", slug: "gym-programs", subtitle: "Local athletic spaces", icon: Building2 },
  { name: "Road Cycling", slug: "cycling", subtitle: "Group rides and spin", icon: Bike },
  { name: "City Walks", slug: "sightseeing", subtitle: "Neighborhood photo walks", icon: Camera },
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
      {/* Airy, Realistic Hero */}
      <section className="relative bg-card border-b border-border overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Hero Copy */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-6 space-y-7 min-w-0"
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-muted border border-border text-xs font-medium text-foreground/80">
                <Compass className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>Real sessions · Local spaces · Active living</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-semibold text-foreground leading-[1.18]">
                Step outside. Move with people who actually show up.
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl">
                Find morning trail hikes, neighborhood run clubs, and verified local studios — built for consistent, everyday movement without the noise.
              </p>

              {/* Auth-respecting primary CTAs (strictly no partner-finder leaks when logged out) */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                {isSignedIn ? (
                  <>
                    <Button
                      asChild
                      size="lg"
                      className="rounded-xl px-7 h-12 text-sm font-medium shadow-sm w-full sm:w-auto"
                    >
                      <Link to="/discover">
                        Explore Activities
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Link>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      size="lg"
                      className="rounded-xl px-7 h-12 text-sm font-medium w-full sm:w-auto"
                    >
                      <Link to="/vendors">Browse Studios</Link>
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      asChild
                      size="lg"
                      className="rounded-xl px-7 h-12 text-sm font-medium shadow-sm w-full sm:w-auto"
                    >
                      <Link to="/signup">
                        Get Started Free
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Link>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      size="lg"
                      className="rounded-xl px-7 h-12 text-sm font-medium w-full sm:w-auto"
                    >
                      <Link to="/events">Browse Public Events</Link>
                    </Button>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-border">
                <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                  <span>Moderated &amp; verified</span>
                </div>
                <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                  <Building2 className="w-4 h-4 text-primary shrink-0" />
                  <span>Local gyms &amp; clubs</span>
                </div>
                <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                  <span>Direct event booking</span>
                </div>
              </div>
            </motion.div>

            {/* Right Framed Photography — clean stack on mobile (zero overlap!) */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="lg:col-span-6 min-w-0"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
                <div className="sm:col-span-7 rounded-2xl overflow-hidden border border-border bg-muted aspect-[4/3] sm:aspect-auto sm:min-h-[380px]">
                  <img
                    src={heroHiking}
                    alt="Outdoor trail hike"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="sm:col-span-5 flex flex-col gap-4">
                  <div className="rounded-2xl overflow-hidden border border-border bg-muted aspect-[16/9] sm:aspect-auto sm:flex-1">
                    <img
                      src={gymImage}
                      alt="Local studio training"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="rounded-2xl bg-slate-900 text-white p-5 sm:p-6 space-y-2">
                    <p className="text-xs font-medium uppercase tracking-wider text-sky-300">
                      Built for consistency
                    </p>
                    <p className="text-sm text-slate-200 leading-relaxed">
                      Trails, studio sessions, and neighborhood meetups — organized in one calm place.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Disciplines & Categories */}
      <section className="py-16 sm:py-24 bg-background border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-primary">
                Categories
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-foreground">
                Pick how you want to move
              </h2>
            </div>
            <Link
              to="/discover"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:text-primary transition-colors"
            >
              Browse all activities
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
            {categoryItems.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.slug}
                  to={`/category/${cat.slug}`}
                  className="group bg-card rounded-2xl border border-border p-5 sm:p-6 hover:border-primary/40 hover:shadow-sm transition-all min-w-0"
                >
                  <div className="w-10 h-10 rounded-xl bg-muted group-hover:bg-primary/10 flex items-center justify-center mb-4 transition-colors">
                    <Icon className="w-5 h-5 text-foreground/80 group-hover:text-primary transition-colors" />
                  </div>
                  <h3 className="font-semibold text-base text-foreground">
                    {cat.name}
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
                    {cat.subtitle}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Experiences */}
      <section className="py-16 sm:py-24 bg-card border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-primary">
                Upcoming Sessions
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-foreground">
                Happening around your community
              </h2>
            </div>
            <Link
              to="/events"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:text-primary transition-colors"
            >
              View full calendar
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredActivities.map((activity) => (
              <ActivityCard key={activity.id} {...activity} />
            ))}
          </div>
        </div>
      </section>

      {/* Hosts & Studios */}
      <section className="py-16 sm:py-24 bg-background border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-medium uppercase tracking-wider text-primary">
              For Hosts &amp; Venues
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-foreground">
              Built for community organizers and fitness spaces
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
            <div className="bg-card rounded-2xl border border-border p-7 sm:p-9 flex flex-col justify-between gap-7">
              <div className="space-y-3.5">
                <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-primary" />
                </div>
                <h3 className="text-xl font-semibold text-foreground">Host Group Workouts &amp; Runs</h3>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  Publish free community meetups or ticketed coaching sessions. Follow attendee registrations, messages, and payouts cleanly in one dashboard.
                </p>
              </div>
              <div>
                <Button asChild variant="outline" className="rounded-xl h-11 px-5">
                  <Link to={isSignedIn ? "/create" : "/signup"}>
                    {isSignedIn ? "Create an Activity" : "Sign Up to Host"}
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Link>
                </Button>
              </div>
            </div>

            <div className="bg-card rounded-2xl border border-border p-7 sm:p-9 flex flex-col justify-between gap-7">
              <div className="space-y-3.5">
                <div className="w-11 h-11 rounded-xl bg-muted flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-foreground" />
                </div>
                <h3 className="text-xl font-semibold text-foreground">Partner Gyms &amp; Studios</h3>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  Showcase your training facility, receive service inquiries directly from local members, and accept monthly memberships through integrated checkout.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row flex-wrap gap-3">
                <Button asChild className="rounded-xl h-11 px-5">
                  <Link to="/vendors">Explore Studios</Link>
                </Button>
                <Button asChild variant="outline" className="rounded-xl h-11 px-5">
                  <Link to="/vendor-signup">Apply as a Partner</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How OutGo Works + Grounded Footer Banner */}
      <section className="py-16 sm:py-24 bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-primary">
                Simple Flow
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-foreground">
                How OutGo works
              </h2>
            </div>
            <Link
              to="/how-it-works"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:text-primary transition-colors"
            >
              Read full guide
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {[
              {
                step: "01",
                title: "Create your profile",
                desc: "Verify your email, set your city automatically or manually, and share the workouts you enjoy.",
              },
              {
                step: "02",
                title: "Book events or local gyms",
                desc: "Reserve a spot at nearby sessions, purchase monthly gym passes, or unlock member pairing once signed in.",
              },
              {
                step: "03",
                title: "Stay protected every step",
                desc: "Automated safety screening and one-click reporting help keep every interaction and meetup respectful.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-border bg-background/60 p-6 sm:p-7 space-y-3"
              >
                <span className="inline-block font-mono text-xs font-medium text-primary">
                  {item.step}
                </span>
                <h3 className="text-lg font-semibold text-foreground">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Grounded Editorial Banner */}
          <div className="rounded-3xl bg-slate-900 text-white p-7 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-semibold text-white">
                Ready for your next session outdoors or in the studio?
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Join free in under a minute, or list your studio to reach active neighbors.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 shrink-0 w-full md:w-auto">
              {isSignedIn ? (
                <Button asChild size="lg" className="rounded-xl h-12 px-6 font-medium w-full sm:w-auto">
                  <Link to="/discover">Open Discover Feed</Link>
                </Button>
              ) : (
                <>
                  <Button asChild size="lg" className="rounded-xl h-12 px-6 font-medium w-full sm:w-auto">
                    <Link to="/signup">Create Account</Link>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="border-slate-700 bg-transparent text-white hover:bg-slate-800 rounded-xl h-12 px-6 font-medium w-full sm:w-auto">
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
