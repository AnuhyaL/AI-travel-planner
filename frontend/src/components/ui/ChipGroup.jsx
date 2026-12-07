import { Check } from "lucide-react";

/**
 * Multi-select chips. `options` can be strings or {value, label, description}.
 * `value` is the array of selected values.
 */
export default function ChipGroup({ options, value, onChange, max, ariaLabel, size = "md" }) {
  const items = options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const atMax = max !== undefined && value.length >= max;

  const toggle = (v) => {
    if (value.includes(v)) onChange(value.filter((x) => x !== v));
    else if (!atMax) onChange([...value, v]);
  };

  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {items.map((item) => {
        const selected = value.includes(item.value);
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={selected}
            disabled={!selected && atMax}
            onClick={() => toggle(item.value)}
            title={item.description}
            className={`inline-flex items-center gap-1.5 rounded-full border transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${
              size === "sm" ? "px-3 py-1 text-xs" : "px-4 py-2 text-sm"
            } ${
              selected
                ? "border-navy bg-navy text-cream"
                : "border-sand bg-white text-navy hover:border-navy/40"
            }`}
          >
            {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
