import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary: "bg-navy text-cream hover:bg-navy-light shadow-sm",
  accent: "bg-sage text-white hover:bg-sage-dark shadow-sm",
  secondary: "bg-white text-navy border border-sand hover:border-navy/30 hover:bg-cream",
  ghost: "text-navy hover:bg-cream-dark",
  danger: "bg-terracotta text-white hover:bg-terracotta/90",
  light: "bg-white/90 text-navy hover:bg-white backdrop-blur",
};

const SIZES = {
  sm: "h-9 px-3.5 text-sm gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-13 px-7 text-base gap-2",
};

/**
 * One button for the whole app.
 * - Pass `to` to render a router Link styled as a button.
 * - Pass `loading` to show a spinner and disable it.
 */
export default function Button({
  variant = "primary",
  size = "md",
  to,
  loading = false,
  disabled,
  className = "",
  children,
  type = "button",
  ...props
}) {
  const classes = `inline-flex shrink-0 items-center justify-center rounded-full font-medium transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} className={classes} disabled={disabled || loading} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
