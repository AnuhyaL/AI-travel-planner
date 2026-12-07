import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from "lucide-react";

function iconFor(code) {
  if (code == null) return CloudSun;
  if (code === 0 || code === 1) return Sun;
  if (code === 2) return CloudSun;
  if (code === 3) return Cloud;
  if (code === 45 || code === 48) return CloudFog;
  if ([71, 73, 75, 77, 85, 86].includes(code)) return CloudSnow;
  if (code >= 95) return CloudLightning;
  return CloudRain;
}

/** Real Open-Meteo forecast for one day, or an honest "not available yet". */
export default function WeatherBadge({ weather, compact = false }) {
  if (!weather) return null;
  if (!weather.available) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-cream-dark px-2.5 py-1 text-xs text-navy-muted" title={weather.message}>
        <CloudSun className="h-3.5 w-3.5" aria-hidden="true" />
        {compact ? "No forecast yet" : weather.message}
      </span>
    );
  }
  const Icon = iconFor(weather.code);
  const temps = `${Math.round(weather.tempMaxC)}° / ${Math.round(weather.tempMinC)}°C`;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
        weather.isWet ? "bg-[#e3ecf6] text-[#2f5f93]" : "bg-sage-light text-sage-dark"
      }`}
      title={`Open-Meteo forecast: ${weather.summary}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {weather.summary} · {temps}
      {weather.precipitationProbability != null && !compact && <> · {weather.precipitationProbability}% rain</>}
    </span>
  );
}
