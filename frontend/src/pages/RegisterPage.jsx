import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { Check, Eye, EyeOff, MailCheck } from "lucide-react";
import AuthLayout from "../components/layout/AuthLayout.jsx";
import Button from "../components/ui/Button.jsx";
import FormField from "../components/ui/FormField.jsx";
import SupabaseSetupNotice from "../components/ui/SupabaseSetupNotice.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { validateEmail, validatePassword } from "../lib/validation.js";

export default function RegisterPage() {
  const { signUp, isAuthenticated, isConfigured } = useAuth();
  const location = useLocation();
  const redirectTo = location.state?.from ?? "/app";

  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirmationSentTo, setConfirmationSentTo] = useState("");

  if (isAuthenticated) return <Navigate to={redirectTo} replace />;

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((er) => ({ ...er, [field]: undefined }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    const found = {
      name: form.name.trim() ? undefined : "Please enter your name.",
      email: validateEmail(form.email) ?? undefined,
      password: validatePassword(form.password) ?? undefined,
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;

    setLoading(true);
    try {
      const { needsEmailConfirmation } = await signUp(form);
      if (needsEmailConfirmation) setConfirmationSentTo(form.email.trim().toLowerCase());
    } catch (err) {
      setFormError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (confirmationSentTo) {
    return (
      <AuthLayout title="Check your inbox" subtitle="One last step to activate your account.">
        <div className="card p-6 text-center">
          <MailCheck className="mx-auto h-10 w-10 text-sage" aria-hidden="true" />
          <p className="mt-4 text-sm text-navy-muted">
            We sent a confirmation link to <span className="font-semibold text-navy">{confirmationSentTo}</span>.
            Open it on this device and you'll be signed in.
          </p>
          <p className="mt-4 text-xs text-navy-muted">Can't find it? Check your spam folder.</p>
          <Button to="/login" variant="secondary" className="mt-6">
            Back to sign in
          </Button>
        </div>
      </AuthLayout>
    );
  }

  const longEnough = form.password.length >= 8;

  return (
    <AuthLayout
      title="Start planning"
      subtitle="Create your free account and plan your first trip in minutes."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" state={location.state} className="font-semibold text-sage-dark hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {!isConfigured ? (
        <SupabaseSetupNotice />
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          {formError && (
            <p role="alert" className="rounded-xl bg-terracotta-light px-4 py-3 text-sm text-terracotta">
              {formError}
            </p>
          )}
          <FormField id="name" label="Full name" error={errors.name}>
            <input id="name" autoComplete="name" className={`input ${errors.name ? "input-error" : ""}`} value={form.name} onChange={update("name")} placeholder="Your name" maxLength={80} />
          </FormField>
          <FormField id="email" label="Email" error={errors.email}>
            <input id="email" type="email" autoComplete="email" className={`input ${errors.email ? "input-error" : ""}`} value={form.email} onChange={update("email")} placeholder="you@example.com" />
          </FormField>
          <FormField id="password" label="Password" error={errors.password}>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                className={`input pr-11 ${errors.password ? "input-error" : ""}`}
                value={form.password}
                onChange={update("password")}
                placeholder="At least 8 characters"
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
            {!errors.password && form.password && (
              <p className={`mt-1.5 flex items-center gap-1 text-xs ${longEnough ? "text-sage-dark" : "text-navy-muted"}`}>
                <Check className="h-3.5 w-3.5" aria-hidden="true" /> At least 8 characters
              </p>
            )}
          </FormField>
          <Button type="submit" loading={loading} className="w-full" size="lg" variant="accent">
            Create account
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
