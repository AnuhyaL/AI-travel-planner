import { useState } from "react";
import { Plus } from "lucide-react";
import Button from "../ui/Button.jsx";
import FormField from "../ui/FormField.jsx";
import { BUDGET_CATEGORIES } from "../../lib/budget.js";
import { todayISO } from "../../lib/dates.js";

/** Log an ACTUAL expense (money really spent), kept separate from estimates. */
export default function ExpenseForm({ currency, onAdd }) {
  const blank = { category: "food", amount: "", description: "", spentOn: todayISO() };
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((er) => ({ ...er, [field]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    const found = {};
    if (!form.amount || Number.isNaN(amount) || amount <= 0) found.amount = "Enter an amount above zero.";
    else if (amount > 100_000_000) found.amount = "That amount is too large.";
    if (!form.description.trim()) found.description = "Add a short description.";
    if (!form.spentOn) found.spentOn = "Pick a date.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    setServerError("");
    try {
      await onAdd({ ...form, amount });
      // Keep the category and date: people often log several expenses in a row.
      setForm({ ...blank, category: form.category, spentOn: form.spentOn });
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      {serverError && (
        <p role="alert" className="rounded-xl bg-terracotta-light px-4 py-3 text-sm text-terracotta sm:col-span-2">
          {serverError}
        </p>
      )}
      <FormField id="exp-category" label="Category">
        <select id="exp-category" className="input" value={form.category} onChange={update("category")}>
          {BUDGET_CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>{c.label}</option>
          ))}
        </select>
      </FormField>
      <FormField id="exp-amount" label={`Amount (${currency})`} error={errors.amount}>
        <input id="exp-amount" type="number" min="0" step="0.01" inputMode="decimal" className={`input ${errors.amount ? "input-error" : ""}`} value={form.amount} onChange={update("amount")} placeholder="0" />
      </FormField>
      <FormField id="exp-description" label="Description" error={errors.description}>
        <input id="exp-description" className={`input ${errors.description ? "input-error" : ""}`} value={form.description} onChange={update("description")} placeholder="e.g. Dinner at the night market" maxLength={120} />
      </FormField>
      <FormField id="exp-date" label="Date" error={errors.spentOn}>
        <input id="exp-date" type="date" className={`input ${errors.spentOn ? "input-error" : ""}`} value={form.spentOn} onChange={update("spentOn")} />
      </FormField>
      <div className="sm:col-span-2">
        <Button type="submit" variant="primary" loading={saving} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden="true" /> Add expense
        </Button>
      </div>
    </form>
  );
}
