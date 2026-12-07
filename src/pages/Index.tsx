import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Users,
  MapPin,
  Calendar,
  Sparkles,
  ChevronRight,
  MessageCircle,
  ShieldCheck,
  Zap,
  CheckCircle2,
  Footprints,
  Dumbbell,
  Mountain,
  Tent,
  Heart,
  Building2,
  Camera,
  Bike,
} from "lucide-react";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import CategoryCard from "@/components/cards/CategoryCard";
import ActivityCard from "@/components/cards/ActivityCard";
import { supabase } from "@/integrations/supabase/client";
import heroImage from "@/assets/hero-hiking.jpg";
import yogaImage from "@/assets/activity-yoga.jpg";
import runningImage from "@/assets/activity-running.jpg";
import campingImage from "@/assets/activity-camping.jpg";
import gymImage from "@/assets/activity-gym.jpg";

const categories = [
  { name: "Walking & Jogging", icon: Footprints, count: 248, color: "hsl(217, 91%, 53%)" },
  { name: "Fitness & Workouts", icon: Dumbbell, count: 186, color: "hsl(199, 89%, 60%)" },
  { name: "Hiking", icon: Mountain, count: 124, color: "hsl(145, 60%, 40%)" },
  { name: "Cycling", icon: Bike, count: 142, color: "hsl(217, 91%, 53%)" },
  { name: "Wellness Programs", icon: Heart, count: 156, color: "hsl(280, 60%, 55%)" },
  { name: "Gym Programs", icon: Building2, count: 212, color: "hsl(217, 91%, 53%)" },
  { name: "Camping", icon: Tent, count: 89, color: "hsl(30, 70%, 45%)" },
  { name: "Sightseeing", icon: Camera, count: 97, color: "hsl(199, 89%, 60%)" },
];

const showcaseActivities = [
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
  },
];

const platformFeatures = [
  {
    icon: Users,
    title: "Pace-Matched Pairing",
    description: "Connect with verified local members matched by workout pace, preferred schedule, and interests.",
  },
  {
    icon: MessageCircle,
    title: "Real-Time Chat",
    description: "Message activity partners directly in-app to coordinate meetup spots and stay accountable.",
  },
  {
    icon: Calendar,
    title: "Session Scheduler",
    description: "Propose dates, select activity types, and share exact meetup pins in a single tap.",
  },
  {
    icon: ShieldCheck,
    title: "Verified Community",
    description: "Required profile verification keeps member interactions authentic, safe, and purpose-driven.",
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const Index = () => {
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  return (
    <Layout>
      {/* Hero Section */}
      <section className="relative min-h-[84vh] flex items-center overflow-hidden bg-slate-950">
        <div className="absolute inset-0">
          <img
            src={heroImage}
            alt="Active community hiking outdoors together"
            className="w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/80 to-slate-950/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
        </div>

        <div className="container-app relative z-10 py-16 lg:py-24">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            {/* Left Column: Primary Copy & CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7 }}
              className="lg:col-span-7 max-w-2xl"
            >
              <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md border border-white/15 text-sky-200 px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium mb-6">
                <Sparkles className="h-4 w-4 text-sky-400" />
                Your active social community awaits
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white mb-6 leading-[1.1] tracking-tight">
                Connect. Move.{" "}
                <span className="bg-clip-text text-transparent bg-gradient-to-r from-sky-300 via-blue-400 to-cyan-200">
                  Live Better.
                </span>
              </h1>

              <p className="text-base sm:text-lg lg:text-xl text-slate-300 mb-8 leading-relaxed max-w-xl">
                Find reliable workout partners matched to your pace and schedule, join local group sessions, and stay consistent together.
              </p>

              <div className="flex flex-col sm:flex-row gap-3.5 mb-10">
                {user ? (
                  <>
                    <Link to="/find-partner">
                      <Button size="xl" className="w-full sm:w-auto gap-2 rounded-xl shadow-lg shadow-primary/30 font-semibold">
                        Find a Partner
                        <ArrowRight className="h-5 w-5" />
                      </Button>
                    </Link>
                    <Link to="/discover">
                      <Button
                        variant="outline"
                        size="xl"
                        className="w-full sm:w-auto rounded-xl bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white backdrop-blur-sm"
                      >
                        Explore Activities
                      </Button>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link to="/signup">
                      <Button size="xl" className="w-full sm:w-auto gap-2 rounded-xl shadow-lg shadow-primary/30 font-semibold">
                        Get Started Free
                        <ArrowRight className="h-5 w-5" />
                      </Button>
                    </Link>
                    <Link to="/discover">
                      <Button
                        variant="outline"
                        size="xl"
                        className="w-full sm:w-auto rounded-xl bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white backdrop-blur-sm"
                      >
                        Explore Activities
                      </Button>
                    </Link>
                  </>
                )}
              </div>

              {/* Clean Trust Indicators */}
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-x-6 gap-y-3 pt-4 border-t border-white/10 text-sm text-slate-300">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-sky-400 shrink-0" />
                  <span>Free to Join</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-sky-400 shrink-0" />
                  <span>Verified Members</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-sky-400 shrink-0" />
                  <span>1-on-1 Chat &amp; Planning</span>
                </div>
              </div>
            </motion.div>

            {/* Right Column: Interactive Glassmorphism Product Preview Card */}
            <motion.div
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7, delay: 0.15 }}
              className="hidden lg:block lg:col-span-5"
            >
              <div className="relative">
                <div className="absolute -inset-4 bg-gradient-to-br from-primary/30 to-sky-400/20 rounded-3xl blur-2xl opacity-60 pointer-events-none" />

                <div className="relative bg-slate-900/80 backdrop-blur-xl border border-white/15 rounded-3xl p-6 shadow-2xl space-y-5">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0040A8] to-[#00A8FF] flex items-center justify-center text-white font-bold shadow-md">
                        O
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">Smart Partner Matching</p>
                        <p className="text-xs text-slate-400">Matched by pace, goals &amp; schedule</p>
                      </div>
                    </div>
                    <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20">
                      Live
                    </Badge>
                  </div>

                  {/* Feature Preview Tiles */}
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary/20 text-sky-300 flex items-center justify-center">
                          <Zap className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-white">Activity &amp; Pace Sync</p>
                          <p className="text-xs text-slate-400">Walking, Jogging, Cycling &amp; Gym</p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-sky-300">Matched</span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary/20 text-sky-300 flex items-center justify-center">
                          <MessageCircle className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-white">Direct Messaging</p>
                          <p className="text-xs text-slate-400">Coordinate before every meetup</p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-sky-300">Instant</span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary/20 text-sky-300 flex items-center justify-center">
                          <Calendar className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-white">Session Scheduling</p>
                          <p className="text-xs text-slate-400">Pick time, workout &amp; pin spot</p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-sky-300">Built-In</span>
                    </div>
                  </div>

                  <div className="pt-2">
                    <Link to={user ? "/find-partner" : "/signup"} className="block">
                      <Button className="w-full rounded-xl gap-2 font-semibold">
                        {user ? "Open Partner Finder" : "Join Community Now"}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Core Platform Capabilities Strip */}
      <section className="relative z-20 -mt-10 pb-8">
        <div className="container-app">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {platformFeatures.map((feat, idx) => (
              <motion.div
                key={feat.title}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 * idx }}
                className="bg-card border border-border/80 rounded-2xl p-5 shadow-lg shadow-slate-900/5 hover:border-primary/30 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-3.5">
                  <feat.icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-base text-foreground mb-1">{feat.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{feat.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="py-16 lg:py-20">
        <div className="container-app">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-primary bg-primary/10 px-3 py-1 rounded-full">
              Categories
            </span>
            <h2 className="text-3xl md:text-4xl font-bold mt-3 mb-3">Explore Every Way to Move</h2>
            <p className="text-muted-foreground text-base md:text-lg max-w-2xl mx-auto">
              From casual morning walks to structured strength workouts and weekend hikes
            </p>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid grid-cols-2 md:grid-cols-4 gap-4"
          >
            {categories.map((category) => (
              <motion.div key={category.name} variants={itemVariants}>
                <CategoryCard {...category} />
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Community Highlights */}
      <section className="py-16 lg:py-20 bg-muted/40 border-y border-border/50">
        <div className="container-app">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10"
          >
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-primary bg-primary/10 px-3 py-1 rounded-full">
                Experiences
              </span>
              <h2 className="text-3xl md:text-4xl font-bold mt-3 mb-2">Popular Group Experiences</h2>
              <p className="text-muted-foreground text-base md:text-lg">
                Join welcoming community sessions or host your own meetup
              </p>
            </div>
            <Link to="/discover">
              <Button variant="outline" className="gap-2 group rounded-xl">
                Browse All Activities
                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Button>
            </Link>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6"
          >
            {showcaseActivities.map((activity) => (
              <motion.div key={activity.id} variants={itemVariants}>
                <ActivityCard {...activity} />
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 lg:py-24">
        <div className="container-app">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-14"
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-primary bg-primary/10 px-3 py-1 rounded-full">
              Simple Process
            </span>
            <h2 className="text-3xl md:text-4xl font-bold mt-3 mb-3">How OutGo Works</h2>
            <p className="text-muted-foreground text-base md:text-lg max-w-2xl mx-auto">
              Go from solo workouts to genuine active connections in three steps
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
            {[
              {
                step: "Step 01",
                icon: MapPin,
                title: "Set Up Your Profile",
                description:
                  "Add your location, preferred workout times, fitness pace, and interests so compatible partners can find you.",
              },
              {
                step: "Step 02",
                icon: Users,
                title: "Pair & Message",
                description:
                  "Send pairing invites to real members nearby, accept incoming requests, and chat directly to plan your meetup.",
              },
              {
                step: "Step 03",
                icon: Calendar,
                title: "Schedule & Get Moving",
                description:
                  "Lock in your session date and meeting spot together or join group activities and local fitness events.",
              },
            ].map((item, index) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.12 }}
                className="bg-card border border-border/80 rounded-3xl p-8 shadow-sm hover:shadow-md transition-shadow relative"
              >
                <div className="flex items-center justify-between mb-6">
                  <div className="gradient-bg-primary w-14 h-14 rounded-2xl flex items-center justify-center shadow-md shadow-primary/20">
                    <item.icon className="h-7 w-7 text-primary-foreground" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-primary bg-primary/10 px-3 py-1 rounded-full">
                    {item.step}
                  </span>
                </div>
                <h3 className="text-xl font-semibold mb-2.5 text-foreground">{item.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{item.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA Section */}
      <section className="pb-20 pt-4">
        <div className="container-app">
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="rounded-3xl p-10 md:p-16 text-center relative overflow-hidden bg-gradient-to-br from-[#0040A8] via-[#2563EB] to-[#00A8FF] shadow-xl shadow-primary/20"
          >
            <div className="relative z-10 max-w-2xl mx-auto">
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-5 tracking-tight">
                Ready to Move Together?
              </h2>
              <p className="text-base md:text-lg text-blue-100 mb-8 leading-relaxed">
                Create your free account today to match with nearby activity partners, schedule workouts, and join community events.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link to={user ? "/find-partner" : "/signup"}>
                  <Button
                    size="xl"
                    className="w-full sm:w-auto bg-white text-[#0040A8] hover:bg-blue-50 font-semibold gap-2 rounded-xl shadow-lg"
                  >
                    {user ? "Find Partners Now" : "Get Started Free"}
                    <ArrowRight className="h-5 w-5" />
                  </Button>
                </Link>
                <Link to="/vendor-signup">
                  <Button
                    variant="outline"
                    size="xl"
                    className="w-full sm:w-auto rounded-xl bg-white/10 border-white/30 text-white hover:bg-white/20 hover:text-white"
                  >
                    Partner With Us
                  </Button>
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </section>
    </Layout>
  );
};

export default Index;
