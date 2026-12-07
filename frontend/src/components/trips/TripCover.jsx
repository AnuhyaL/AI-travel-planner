// Artwork for a trip. We deliberately do NOT show a stock photo here: a random
// photo labelled with the user's destination would misrepresent the place.

const PALETTES = [
  ["#1b2a41", "#2c3e5c", "#6b8f71"],
  ["#557359", "#6b8f71", "#e3d6bd"],
  ["#2c3e5c", "#5a6780", "#c46a4a"],
  ["#1b2a41", "#557359", "#e3d6bd"],
  ["#c46a4a", "#b36a54", "#1b2a41"],
  ["#5a6780", "#6b8f71", "#f7f3ea"],
];

function hash(text) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export default function TripCover({ destination, className = "", children }) {
  const [a, b, c] = PALETTES[hash(destination.toLowerCase()) % PALETTES.length];
  const patternId = `contour-${hash(destination)}`;

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{ background: `linear-gradient(135deg, ${a} 0%, ${b} 60%, ${c} 140%)` }}
    >
      {/* Topographic contour lines */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.18]" aria-hidden="true">
        <defs>
          <pattern id={patternId} width="160" height="160" patternUnits="userSpaceOnUse">
            <g fill="none" stroke="#f7f3ea" strokeWidth="1">
              <circle cx="80" cy="80" r="20" />
              <circle cx="80" cy="80" r="40" />
              <circle cx="80" cy="80" r="60" />
              <circle cx="80" cy="80" r="80" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
      <div className="relative h-full">{children}</div>
    </div>
  );
}
