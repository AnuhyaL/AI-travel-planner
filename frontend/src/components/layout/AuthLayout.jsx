import SmartImage from "../ui/SmartImage.jsx";
import Logo from "../ui/Logo.jsx";
import { AUTH_IMAGE } from "../../data/images.js";

/** Split layout for login/register: form on the left, photo on the right. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12 animate-fade-up">
          <h1 className="text-4xl font-semibold">{title}</h1>
          {subtitle && <p className="mt-3 text-navy-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-navy-muted">{footer}</div>}
        </div>
      </div>
      <div className="relative hidden p-4 lg:block">
        <SmartImage src={AUTH_IMAGE.src} alt={AUTH_IMAGE.alt} eager className="h-full w-full rounded-[2rem]" />
        <div className="absolute inset-4 rounded-[2rem] bg-gradient-to-t from-navy/70 via-transparent to-transparent" />
        <blockquote className="absolute inset-x-12 bottom-12 text-white">
          <p className="font-display text-3xl leading-snug">
            “Travel slower, see more. Let the planning take minutes, not weekends.”
          </p>
          <footer className="mt-3 text-sm text-white/70">Lago di Braies, Dolomites</footer>
        </blockquote>
      </div>
    </div>
  );
}
