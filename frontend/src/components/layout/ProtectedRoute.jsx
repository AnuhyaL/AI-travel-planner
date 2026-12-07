import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Loader2, ServerCrash } from "lucide-react";
import Button from "../ui/Button.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

function FullPageMessage({ children }) {
  return <div className="flex min-h-screen items-center justify-center px-6">{children}</div>;
}

/** Sends signed-out visitors to /login and brings them back afterwards. */
export default function ProtectedRoute() {
  const { isAuthenticated, loading, profileError, retryProfile, signOut } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <FullPageMessage>
        <div role="status" className="flex items-center gap-3 text-navy-muted">
          <Loader2 className="h-5 w-5 animate-spin text-sage" aria-hidden="true" />
          Loading your account…
        </div>
      </FullPageMessage>
    );
  }

  if (profileError) {
    // Signed in with Supabase, but our backend couldn't load the profile.
    return (
      <FullPageMessage>
        <div className="card max-w-md p-8 text-center">
          <ServerCrash className="mx-auto h-8 w-8 text-terracotta" aria-hidden="true" />
          <h1 className="mt-4 text-2xl font-semibold">We couldn't load your account</h1>
          <p className="mt-2 text-sm text-navy-muted">{profileError.message}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button onClick={retryProfile}>Try again</Button>
            <Button variant="secondary" onClick={signOut}>Sign out</Button>
          </div>
        </div>
      </FullPageMessage>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <Outlet />;
}
