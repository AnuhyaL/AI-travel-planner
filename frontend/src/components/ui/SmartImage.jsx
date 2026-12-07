import { useState } from "react";

/**
 * <img> that fades in when loaded and falls back to a soft gradient if it fails.
 * Positioning (relative/absolute) is left to the caller's className.
 */
export default function SmartImage({ src, alt, className = "", eager = false }) {
  const [status, setStatus] = useState("loading");

  return (
    <div className={`overflow-hidden bg-gradient-to-br from-sand via-cream-dark to-sage-light ${className}`}>
      {status !== "error" && (
        <img
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("error")}
          className={`h-full w-full object-cover transition-opacity duration-700 ${
            status === "loaded" ? "opacity-100" : "opacity-0"
          }`}
        />
      )}
    </div>
  );
}
