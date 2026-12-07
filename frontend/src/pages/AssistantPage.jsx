import { useEffect, useRef, useState } from "react";
import { Bot, KeyRound, Loader2, Send, Sparkles, Trash2 } from "lucide-react";
import PageHeader from "../components/layout/PageHeader.jsx";
import Button from "../components/ui/Button.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import TripSelector from "../components/trips/TripSelector.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useSelectedTrip } from "../hooks/useSelectedTrip.js";
import { clearChat, getChat, sendChat } from "../lib/api.js";
import { initials } from "../lib/format.js";

const SUGGESTIONS = [
  "Can you suggest cheaper options for day 1?",
  "Which planned activities are outdoors if it rains?",
  "Is this schedule too packed for us?",
  "What should we pack for this weather?",
  "How much have we spent so far against the estimate?",
];
const MAX_LENGTH = 2000;

/** Renders plain text with paragraphs and "- " bullet lists (no HTML from the model). */
function FormattedText({ text }) {
  const blocks = text.split(/\n{2,}/);
  return blocks.map((block, i) => {
    const lines = block.split("\n");
    if (lines.every((l) => /^\s*([-*•]|\d+\.)\s+/.test(l))) {
      return (
        <ul key={i} className="my-1 list-disc space-y-0.5 pl-5">
          {lines.map((l, j) => (
            <li key={j}>{l.replace(/^\s*([-*•]|\d+\.)\s+/, "").replace(/\*\*/g, "")}</li>
          ))}
        </ul>
      );
    }
    return (
      <p key={i} className="whitespace-pre-line [&:not(:first-child)]:mt-2">
        {block.replace(/\*\*/g, "")}
      </p>
    );
  });
}

function Message({ message, userName }) {
  const isUser = message.role === "user";
  return (
    <li className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
          isUser ? "bg-sage text-white" : "bg-navy text-cream"
        }`}
        aria-hidden="true"
      >
        {isUser ? initials(userName) : <Bot className="h-4 w-4" />}
      </div>
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser ? "rounded-tr-sm bg-navy text-cream" : "rounded-tl-sm bg-cream-dark text-navy"
        }`}
      >
        <span className="sr-only">{isUser ? "You said:" : "Assistant said:"}</span>
        {isUser ? <p className="whitespace-pre-line">{message.content}</p> : <FormattedText text={message.content} />}
      </div>
    </li>
  );
}

function Conversation({ trip, userName }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(null); // the message being answered
  const [error, setError] = useState(null);
  const listRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    getChat(trip.id, { signal: controller.signal })
      .then((history) => setMessages(history))
      .catch((err) => err.name !== "AbortError" && setError(err))
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [trip.id]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, pending]);

  const send = async (text) => {
    const content = text.trim().slice(0, MAX_LENGTH);
    if (!content || pending) return;
    setPending(content);
    setDraft("");
    setError(null);
    try {
      const { userMessage, reply } = await sendChat(trip.id, content);
      setMessages((m) => [...m, userMessage, reply]);
    } catch (err) {
      setError(err);
      setDraft(content); // nothing was saved; let them retry
    } finally {
      setPending(null);
    }
  };

  const clear = async () => {
    try {
      await clearChat(trip.id);
      setMessages([]);
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="card flex h-[calc(100vh-16rem)] min-h-[30rem] flex-col overflow-hidden">
      {messages.length > 0 && (
        <div className="flex justify-end border-b border-cream-dark px-4 py-2">
          <Button size="sm" variant="ghost" onClick={clear} disabled={Boolean(pending)}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Clear conversation
          </Button>
        </div>
      )}
      <ul ref={listRef} className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-8" aria-live="polite">
        {loading ? (
          <li className="flex h-full items-center justify-center" role="status">
            <Loader2 className="h-5 w-5 animate-spin text-sage" aria-hidden="true" />
          </li>
        ) : messages.length === 0 && !pending ? (
          <li className="flex h-full flex-col items-center justify-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sage-light text-sage-dark">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-xl font-semibold">How can I help with {trip.destination}?</h2>
            <p className="mt-1 max-w-md text-sm text-navy-muted">
              I answer from your saved trip, itinerary, weather forecast and expenses. Try one of these:
            </p>
            <div className="mt-5 flex max-w-2xl flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-full border border-sand bg-white px-4 py-2 text-sm transition hover:border-navy/40 hover:bg-cream"
                >
                  {s}
                </button>
              ))}
            </div>
          </li>
        ) : (
          <>
            {messages.map((m) => (
              <Message key={m.id} message={m} userName={userName} />
            ))}
            {pending && (
              <>
                <Message message={{ role: "user", content: pending }} userName={userName} />
                <li className="flex items-center gap-2 pl-12 text-sm text-navy-muted" role="status">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Thinking...
                </li>
              </>
            )}
          </>
        )}
      </ul>

      {error && (
        <div role="alert" className="mx-4 mb-2 rounded-xl bg-terracotta-light px-4 py-2.5 text-sm text-terracotta">
          {error.code === "ai_not_configured" && <KeyRound className="mr-1.5 inline h-4 w-4" aria-hidden="true" />}
          {error.message}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
        className="flex items-end gap-3 border-t border-cream-dark bg-white p-4"
      >
        <label htmlFor="chat-input" className="sr-only">Message</label>
        <textarea
          id="chat-input"
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(draft);
            }
          }}
          maxLength={MAX_LENGTH}
          placeholder="Ask about your itinerary..."
          className="input max-h-32 min-h-11 resize-none"
        />
        <Button type="submit" variant="primary" disabled={!draft.trim() || Boolean(pending)} aria-label="Send message" className="w-11 px-0">
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}

export default function AssistantPage() {
  const { user } = useAuth();
  const { trip, trips, selectTrip } = useSelectedTrip();

  if (!trip) {
    return (
      <>
        <PageHeader eyebrow="Assistant" title="AI travel assistant" />
        <EmptyState
          icon={Bot}
          title="Create a trip to chat about it"
          description="The assistant answers questions using your trip details, itinerary, weather and spending."
          action={<Button to="/app/trips/new" variant="accent">Create a trip</Button>}
        />
      </>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Assistant"
        title="AI travel assistant"
        description={`Ask Claude anything about your ${trip.destination} trip.`}
        actions={<TripSelector trips={trips} trip={trip} onSelect={selectTrip} />}
      />
      <Conversation key={trip.id} trip={trip} userName={user?.name} />
    </div>
  );
}
