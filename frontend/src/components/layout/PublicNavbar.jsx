import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import Logo from "../ui/Logo.jsx";
import Button from "../ui/Button.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#destinations", label: "Inspiration" },
];

/** Top navigation for public pages. Transparent over the hero, solid after scrolling. */
export default function PublicNavbar({ overlay = false }) {
  const { isAuthenticated } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const solid = !overlay || scrolled || open;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
        solid ? "bg-cream/90 shadow-sm backdrop-blur-md" : "bg-transparent"
      }`}
    >
      <nav className="mx-auto flex h-18 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Logo light={!solid} />

        {overlay && (
          <ul className="hidden items-center gap-8 md:flex">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  className={`text-sm font-medium transition hover:opacity-70 ${solid ? "text-navy" : "text-white"}`}
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        )}

        <div className="hidden items-center gap-2 md:flex">
          {isAuthenticated ? (
            <Button to="/app" variant={solid ? "primary" : "light"}>
              Go to dashboard
            </Button>
          ) : (
            <>
              <Button to="/login" variant="ghost" className={solid ? "" : "text-white hover:bg-white/15"}>
                Sign in
              </Button>
              <Button to="/register" variant={solid ? "primary" : "light"}>
                Start planning
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          className={`rounded-full p-2 md:hidden ${solid ? "text-navy" : "text-white"}`}
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </nav>

      {open && (
        <div className="border-t border-sand bg-cream px-5 pb-6 md:hidden">
          {overlay && (
            <ul className="py-3">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} onClick={() => setOpen(false)} className="block py-2.5 font-medium">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col gap-2 pt-2">
            {isAuthenticated ? (
              <Button to="/app">Go to dashboard</Button>
            ) : (
              <>
                <Button to="/register">Start planning</Button>
                <Button to="/login" variant="secondary">
                  Sign in
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
