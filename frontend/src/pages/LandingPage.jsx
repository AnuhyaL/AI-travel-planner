import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  CalendarRange,
  CloudSun,
  MapPinned,
  Route,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import PublicNavbar from "../components/layout/PublicNavbar.jsx";
import PublicFooter from "../components/layout/PublicFooter.jsx";
import Button from "../components/ui/Button.jsx";
import SmartImage from "../components/ui/SmartImage.jsx";
import { HERO_IMAGE, INSPIRATION, PLANNING_IMAGE, ROAD_TRIP_IMAGE } from "../data/images.js";
import { useAuth } from "../context/AuthContext.jsx";

const FEATURES = [
  { icon: CalendarRange, title: "Day-by-day itineraries", text: "Morning, afternoon and evening plans with durations, travel time and real breathing room." },
  { icon: MapPinned, title: "Real places only", text: "Attractions and restaurants come from Google Places, so names, hours and ratings are never made up." },
  { icon: Route, title: "Smarter routes", text: "Nearby stops are grouped together so you spend time exploring, not commuting." },
  { icon: CloudSun, title: "Weather-aware", text: "Rain in the forecast? Get indoor alternatives. We say clearly when dates are beyond the forecast." },
  { icon: Wallet, title: "Budget clarity", text: "See estimated costs by category and track what you actually spend, kept clearly separate." },
  { icon: Bot, title: "AI travel assistant", text: "Just ask “Make tomorrow more relaxed” or “find cheaper dinners” and your plan adjusts." },
];

const STEPS = [
  { n: "01", title: "Tell us your trip", text: "Destination, dates, budget, group size and the way you like to travel." },
  { n: "02", title: "We gather real data", text: "Places, opening hours, routes and weather from trusted sources." },
  { n: "03", title: "AI builds your plan", text: "A realistic schedule that fits your budget, pace and interests, ready to tweak." },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const startHref = isAuthenticated ? "/app/trips/new" : "/register";

  return (
    <div className="bg-cream">
      <PublicNavbar overlay />

      {/* Hero */}
      <section className="relative flex min-h-[92vh] items-end overflow-hidden">
        <SmartImage src={HERO_IMAGE.src} alt={HERO_IMAGE.alt} eager className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/40 to-navy/20" />
        <div className="relative mx-auto w-full max-w-7xl px-5 pb-20 pt-32 sm:px-8 sm:pb-28">
          <div className="max-w-3xl animate-fade-up">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-sm font-medium text-white backdrop-blur">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              AI travel planning, grounded in real data
            </p>
            <h1 className="text-5xl font-semibold leading-[1.05] text-white sm:text-7xl">
              Trips that feel <em className="font-normal italic text-sage-light">effortless</em>, planned in minutes.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/85">
              Tell TripWise where you're going, your budget and your style. Get a realistic day-by-day plan with
              real places, travel times, weather-smart backups and free time built in.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button to={startHref} variant="light" size="lg">
                Plan my trip <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <a
                href="#how-it-works"
                className="inline-flex h-13 items-center rounded-full border border-white/40 px-7 text-base font-medium text-white transition hover:bg-white/10"
              >
                See how it works
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-b border-sand/70 bg-white/60">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-5 py-6 text-sm text-navy-muted sm:px-8">
          <span className="flex items-center gap-2 font-medium text-navy">
            <ShieldCheck className="h-4 w-4 text-sage" aria-hidden="true" /> Built on trusted data
          </span>
          <span>Google Places</span>
          <span>Google Routes</span>
          <span>Open-Meteo</span>
          <span>Claude by Anthropic</span>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-24 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage">Everything in one place</p>
          <h2 className="mt-3 text-4xl font-semibold sm:text-5xl">Less research. Better trips.</h2>
          <p className="mt-4 text-lg text-navy-muted">
            TripWise does the hours of tab-hopping for you, then lets the AI organize it into a plan you'd actually
            enjoy following.
          </p>
        </div>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-lift">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-light text-sage-dark">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-5 text-xl font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-navy-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 bg-navy py-24 text-cream">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-light">How it works</p>
            <h2 className="mt-3 text-4xl font-semibold sm:text-5xl">From idea to itinerary in three steps.</h2>
            <ol className="mt-10 space-y-8">
              {STEPS.map((s) => (
                <li key={s.n} className="flex gap-5">
                  <span className="font-display text-3xl font-semibold text-sage-light/70">{s.n}</span>
                  <div>
                    <h3 className="text-xl font-semibold">{s.title}</h3>
                    <p className="mt-1 text-cream/70">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative">
            <SmartImage src={PLANNING_IMAGE.src} alt={PLANNING_IMAGE.alt} className="aspect-[4/5] rounded-card shadow-lift" />
            <SmartImage
              src={ROAD_TRIP_IMAGE.src}
              alt={ROAD_TRIP_IMAGE.alt}
              className="absolute -bottom-8 -left-6 hidden aspect-[4/3] w-1/2 rounded-card border-4 border-navy shadow-lift sm:block"
            />
          </div>
        </div>
      </section>

      {/* Inspiration */}
      <section id="destinations" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-24 sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage">Inspiration</p>
            <h2 className="mt-3 text-4xl font-semibold sm:text-5xl">Where will you go next?</h2>
          </div>
          <Link to={startHref} className="font-semibold text-sage-dark hover:underline">
            Start planning →
          </Link>
        </div>
        <div className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {INSPIRATION.map((d) => (
            <figure key={d.name} className="group relative overflow-hidden rounded-card">
              <SmartImage
                src={d.src}
                alt={d.alt}
                className="aspect-[4/5] w-full transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-navy/10 to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-4 text-white">
                <span className="mb-1.5 inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur">
                  {d.tag}
                </span>
                <p className="font-display text-xl font-semibold">{d.name}</p>
                <p className="text-xs text-white/75">{d.country}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 pb-24 sm:px-8">
        <div className="mx-auto max-w-5xl rounded-[2rem] bg-sage px-8 py-16 text-center text-white shadow-lift sm:px-16">
          <h2 className="text-4xl font-semibold sm:text-5xl">Your next trip, sorted.</h2>
          <p className="mx-auto mt-4 max-w-xl text-white/85">
            Create a free account and get a personalized itinerary for your next destination.
          </p>
          <Button to={startHref} variant="light" size="lg" className="mt-8">
            Get started for free <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
