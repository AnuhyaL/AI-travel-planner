import { Link } from "react-router-dom";
import Logo from "../ui/Logo.jsx";

export default function PublicFooter() {
  return (
    <footer className="bg-navy text-cream/80">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-sm text-sm leading-relaxed">
            Personalized, realistic itineraries built from real places, routes and weather, organized by AI,
            shaped by you.
          </p>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-cream">Product</h4>
          <ul className="space-y-2 text-sm">
            <li><a href="#features" className="hover:text-cream">Features</a></li>
            <li><a href="#how-it-works" className="hover:text-cream">How it works</a></li>
            <li><Link to="/register" className="hover:text-cream">Create an account</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-cream">Data sources</h4>
          <ul className="space-y-2 text-sm">
            <li>Google Places &amp; Routes</li>
            <li>Open-Meteo weather</li>
            <li>Photos from Unsplash</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-6 text-center text-xs text-cream/50">
        © {new Date().getFullYear()} TripWise AI. Estimates are for planning only. Always confirm prices and
        opening hours before you go.
      </div>
    </footer>
  );
}
