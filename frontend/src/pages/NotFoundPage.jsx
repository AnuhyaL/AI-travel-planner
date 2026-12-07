import { Compass } from "lucide-react";
import Button from "../components/ui/Button.jsx";
import Logo from "../components/ui/Logo.jsx";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col px-6 py-8">
      <Logo />
      <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-sage-light text-sage-dark">
          <Compass className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="mt-6 font-display text-6xl font-semibold">404</p>
        <h1 className="mt-2 text-2xl font-semibold">This path isn't on the map</h1>
        <p className="mt-2 text-navy-muted">The page you're looking for doesn't exist or has moved.</p>
        <div className="mt-8 flex gap-3">
          <Button to="/">Go home</Button>
          <Button to="/app" variant="secondary">Dashboard</Button>
        </div>
      </div>
    </div>
  );
}
