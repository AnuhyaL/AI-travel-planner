import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, LogOut, Server } from "lucide-react";
import PageHeader from "../components/layout/PageHeader.jsx";
import Button from "../components/ui/Button.jsx";
import ChipGroup from "../components/ui/ChipGroup.jsx";
import FormField from "../components/ui/FormField.jsx";
import TagInput from "../components/ui/TagInput.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import {
  ACCOMMODATION_OPTIONS,
  ACTIVITY_OPTIONS,
  CURRENCIES,
  DIETARY_OPTIONS,
  TRAVEL_STYLES,
} from "../data/options.js";
import { formatDate } from "../lib/dates.js";
import { initials } from "../lib/format.js";

export default function ProfilePage() {
  const { user, preferences, updateProfile, signOut } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState(user.name);
  const [prefs, setPrefs] = useState(preferences);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const setPref = (key) => (value) => {
    setPrefs((p) => ({ ...p, [key]: value }));
    setSaved(false);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await updateProfile({ name, preferences: prefs });
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Account" title="Your profile" description="Saved preferences pre-fill every new trip you create." />

      <div className="card mb-6 flex items-center gap-5 p-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-sage font-display text-2xl font-semibold text-white">
          {initials(user.name)}
        </div>
        <div className="min-w-0">
          <p className="truncate text-xl font-semibold">{user.name}</p>
          <p className="truncate text-sm text-navy-muted">{user.email}</p>
          <p className="mt-1 text-xs text-navy-muted">Member since {formatDate(user.createdAt.slice(0, 10))}</p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-6">
        <section className="card space-y-6 p-6 sm:p-8">
          <h2 className="text-xl font-semibold">Personal details</h2>
          <div className="grid gap-6 sm:grid-cols-2">
            <FormField id="name" label="Full name" error={error && !name.trim() ? error : undefined}>
              <input id="name" className="input" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} maxLength={80} />
            </FormField>
            <FormField id="email" label="Email" hint="This is the email you sign in with.">
              <input id="email" className="input" value={user.email} disabled />
            </FormField>
          </div>
        </section>

        <section className="card space-y-6 p-6 sm:p-8">
          <h2 className="text-xl font-semibold">Travel preferences</h2>
          <div className="grid gap-6 sm:grid-cols-2">
            <FormField id="homeCurrency" label="Home currency">
              <select id="homeCurrency" className="input" value={prefs.homeCurrency} onChange={(e) => setPref("homeCurrency")(e.target.value)}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </FormField>
            <FormField id="accommodation" label="Preferred accommodation">
              <select id="accommodation" className="input" value={prefs.accommodation} onChange={(e) => setPref("accommodation")(e.target.value)}>
                {ACCOMMODATION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </FormField>
          </div>
          <FormField id="travelStyles" label="Favourite travel styles" hint="Up to 3.">
            <ChipGroup options={TRAVEL_STYLES} value={prefs.travelStyles} onChange={setPref("travelStyles")} max={3} ariaLabel="Favourite travel styles" />
          </FormField>
          <FormField id="activities" label="Activities you enjoy">
            <ChipGroup options={ACTIVITY_OPTIONS} value={prefs.activities} onChange={setPref("activities")} size="sm" ariaLabel="Activities" max={15} />
          </FormField>
          <FormField id="dietary" label="Dietary preferences">
            <ChipGroup options={DIETARY_OPTIONS} value={prefs.dietary} onChange={setPref("dietary")} size="sm" ariaLabel="Dietary preferences" />
          </FormField>
          <FormField id="avoid" label="Things you usually avoid" hint="Press Enter after each one.">
            <TagInput id="avoid" value={prefs.avoid} onChange={setPref("avoid")} placeholder="e.g. Very crowded places" />
          </FormField>
        </section>

        <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
          {saved && (
            <p role="status" className="flex items-center gap-1.5 text-sm text-sage-dark">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Preferences saved
            </p>
          )}
          {error && name.trim() && <p role="alert" className="text-sm text-terracotta">{error}</p>}
          <Button type="submit" variant="accent" loading={saving}>Save changes</Button>
        </div>
      </form>

      <section className="card mt-10 flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Session</h2>
          <p className="text-sm text-navy-muted">
            Check backend connection on the{" "}
            <Link to="/status" className="inline-flex items-center gap-1 font-medium text-sage-dark hover:underline">
              <Server className="h-3.5 w-3.5" aria-hidden="true" /> system status
            </Link>{" "}
            page.
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={async () => {
            await signOut();
            navigate("/");
          }}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
        </Button>
      </section>
    </div>
  );
}
