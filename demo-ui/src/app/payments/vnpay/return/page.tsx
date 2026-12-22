"use client";
import { useEffect, useState } from "react";
import { api } from "@/rebuild/api";
import { useModel } from "@/rebuild/context";
import { Card, Action, Heading, Button } from "@/rebuild/primitives";
type Session = {
  id: string;
  status: string;
  campaignId: string | null;
  purpose: "DONATION" | "WALLET_TOP_UP";
  failureReason: string | null;
};
function normalize(value: string | null) {
  if (!value) return null;
  const compact = value.replaceAll("-", "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(compact)) return null;
  return [
    compact.slice(0, 8),
    compact.slice(8, 12),
    compact.slice(12, 16),
    compact.slice(16, 20),
    compact.slice(20),
  ].join("-");
}
export default function Page() {
  const { refresh } = useModel();
  const [result, setResult] = useState<Session | null>(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const ref = new URLSearchParams(window.location.search).get("vnp_TxnRef");
    const id = normalize(ref ?? sessionStorage.getItem("impacthub-sandbox-id"));
    let tries = 0;
    async function poll() {
      if (!id) {
        if (!cancelled) setError("Missing or invalid payment reference. Return to your donation history.");
        return;
      }
      try {
        const data = await api<Session>("/donations/sandbox/" + id);
        if (cancelled) return;
        if (data.status === "SUCCESS") await refresh();
        if (cancelled) return;
        setResult(data);
        setError("");
        if (data.status === "PENDING") {
          if (++tries < 30) timer = setTimeout(poll, 2000);
          else setError("Payment confirmation is taking longer than expected. Retry status check.");
        } else {
          // Persist a canonical reference in the URL for refresh/back/new tab.
          const url = new URL(window.location.href);
          url.searchParams.set("vnp_TxnRef", id);
          window.history.replaceState(window.history.state, "", url);
          if (normalize(sessionStorage.getItem("impacthub-sandbox-id")) === id)
            sessionStorage.removeItem("impacthub-sandbox-id");
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Unable to verify payment.");
      }
    }
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [attempt, refresh]);
  return (
    <div className="rb-container rb-section">
      <Heading title="Payment result" />
      <Card className="rb-stack">
        <p role="status">
          {error ||
            (!result
              ? "Waiting for verified payment status..."
              : result.status === "SUCCESS"
                ? result.purpose === "WALLET_TOP_UP"
                  ? "Demo wallet top-up credited."
                  : "Sandbox contribution recorded."
                : result.status === "FAILED"
                  ? "Sandbox payment failed: " + (result.failureReason || "Payment not completed")
                  : "Awaiting signed gateway confirmation.")}
        </p>
        {error && (
          <Button
            tone="outline"
            onClick={() => {
              setError("");
              setAttempt((v) => v + 1);
            }}
          >
            Retry status check
          </Button>
        )}
        <Action href={result?.purpose === "WALLET_TOP_UP" ? "/donations#demo-wallet" : "/donations"} tone="blue">
          {result?.purpose === "WALLET_TOP_UP" ? "Back to demo wallet" : "Donation history"}
        </Action>
        {result?.campaignId && <Action href={"/campaigns/" + result.campaignId}>Back to campaign</Action>}
      </Card>
    </div>
  );
}
