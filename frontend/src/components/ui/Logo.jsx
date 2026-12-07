import { Link } from "react-router-dom";

export default function Logo({ to = "/", light = false, className = "" }) {
  return (
    <Link to={to} className={`inline-flex items-center gap-2.5 ${className}`} aria-label="TripWise AI home">
      <svg viewBox="0 0 64 64" className="h-9 w-9" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill={light ? "#F7F3EA" : "#1B2A41"} />
        <path
          d="M32 14c-7.2 0-13 5.6-13 12.6C19 36 32 50 32 50s13-14 13-23.4C45 19.6 39.2 14 32 14z"
          fill={light ? "#1B2A41" : "#F7F3EA"}
        />
        <circle cx="32" cy="27" r="5" fill="#6B8F71" />
      </svg>
      <span className={`font-display text-xl font-semibold ${light ? "text-cream" : "text-navy"}`}>
        TripWise<span className="text-sage"> AI</span>
      </span>
    </Link>
  );
}
