import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/unsubscribe")({
  component: UnsubscribePage,
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search.token === "string" ? search.token : "",
  }),
});

type State =
  | { status: "loading" }
  | { status: "valid"; email: string }
  | { status: "already" }
  | { status: "invalid"; message: string }
  | { status: "submitting" }
  | { status: "done" }
  | { status: "error"; message: string };

function UnsubscribePage() {
  const { token } = Route.useSearch();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    if (!token) {
      setState({ status: "invalid", message: "Missing token." });
      return;
    }
    (async () => {
      try {
        const res = await fetch(
          `/email/unsubscribe?token=${encodeURIComponent(token)}`,
        );
        const data = await res.json();
        if (!res.ok) {
          setState({ status: "invalid", message: data.error ?? "Invalid link." });
          return;
        }
        if (data.already_unsubscribed) {
          setState({ status: "already" });
        } else {
          setState({ status: "valid", email: data.email ?? "" });
        }
      } catch {
        setState({ status: "invalid", message: "Could not validate this link." });
      }
    })();
  }, [token]);

  async function confirm() {
    setState({ status: "submitting" });
    try {
      const res = await fetch("/email/unsubscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setState({ status: "error", message: data.error ?? "Failed to unsubscribe." });
        return;
      }
      setState({ status: "done" });
    } catch {
      setState({ status: "error", message: "Network error. Please try again." });
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-8 text-center shadow-sm">
        <h1 className="text-2xl font-semibold text-foreground">Email preferences</h1>
        <div className="mt-4 text-sm text-muted-foreground">
          {state.status === "loading" && <p>Validating your link…</p>}
          {state.status === "valid" && (
            <>
              <p>
                Unsubscribe <span className="font-medium text-foreground">{state.email}</span> from
                future emails?
              </p>
              <button
                onClick={confirm}
                className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Confirm unsubscribe
              </button>
            </>
          )}
          {state.status === "submitting" && <p>Updating your preferences…</p>}
          {state.status === "already" && <p>You have already been unsubscribed.</p>}
          {state.status === "done" && <p>You've been unsubscribed. Sorry to see you go.</p>}
          {state.status === "invalid" && <p>{state.message}</p>}
          {state.status === "error" && <p className="text-destructive">{state.message}</p>}
        </div>
      </div>
    </div>
  );
}
