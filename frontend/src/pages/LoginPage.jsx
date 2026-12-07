import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import AuthLayout from "../components/layout/AuthLayout.jsx";
import Button from "../components/ui/Button.jsx";
import FormField from "../components/ui/FormField.jsx";
import SupabaseSetupNotice from "../components/ui/SupabaseSetupNotice.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function LoginPage() {
  const { signIn, isAuthenticated, isConfigured, loading: authLoading } = useAuth();
  const location = useLocation();
  const redirectTo = location.state?.from ?? "/app";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Once the session and profile are ready, AuthContext flips isAuthenticated
  // and this sends the user on to where they were going.
  if (isAuthenticated) return <Navigate to={redirectTo} replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await signIn({ email, password });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue planning your trips."
      footer={
        <>
          New to TripWise?{" "}
          <Link to="/register" state={location.state} className="font-semibold text-sage-dark hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      {!isConfigured ? (
        <SupabaseSetupNotice />
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          {error && (
            <p role="alert" className="rounded-xl bg-terracotta-light px-4 py-3 text-sm text-terracotta">
              {error}
            </p>
          )}
          <FormField id="email" label="Email">
            <input
              id="email"
              type="email"
              autoComplete="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </FormField>
          <FormField id="password" label="Password">
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                className="input pr-11"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-navy-muted hover:text-navy"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </FormField>
          {/* Stays busy until the profile has loaded after a successful sign-in. */}
          <Button type="submit" loading={loading || authLoading} className="w-full" size="lg">
            Sign in
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
