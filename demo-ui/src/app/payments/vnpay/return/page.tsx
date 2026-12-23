"use client";
import { useEffect, useState } from "react";
import { api } from "@/rebuild/api";
import { useModel } from "@/rebuild/context";
import { Check, CircleHelp, Clock3, HeartOff, Hourglass, Sparkle, TriangleAlert, Wallet, X } from "lucide-react";
import { money } from "@/lib/data";
import styles from "./result.module.css";
import { Action, Button } from "@/rebuild/primitives";
type Session = {
  id: string;
  amount: string;
  responseCode: string | null;
  status: "PENDING" | "FAILED" | "SUCCESS";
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
  const { refresh, campaigns } = useModel();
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
        if (data.status === "SUCCESS") void refresh().catch(() => {});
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
      } catch {
        if (!cancelled)
          setError("We couldn't check this transaction. Check your history before trying another payment.");
      }
    }
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [attempt, refresh]);
  const wallet = result?.purpose === "WALLET_TOP_UP";
  const campaign = campaigns.find((item) => item.id === result?.campaignId);
  const { title, description, Icon, color } = presentation(result, error);
  return (
    <div className={styles.page}>
      <article className={styles.receipt} aria-labelledby="result-title">
        <header className={styles[color]}>
          <div className={styles.badge} aria-hidden="true">
            <Sparkle size={25} fill="var(--butter)" stroke="none" />
            <Icon size={42} strokeWidth={2.4} />
            <Sparkle size={32} fill="var(--violet-pastel)" stroke="none" />
          </div>
          <div role="status" aria-atomic="true">
            <h1 id="result-title">{title}</h1>
            <p>{description}</p>
          </div>
        </header>
        {result && (
          <dl className={styles.details}>
            <div>
              <dt>Amount</dt>
              <dd>{money(Number(result.amount))}</dd>
            </div>
            <div>
              <dt>{wallet ? "Top up" : "Donation"}</dt>
              <dd>{wallet ? "Demo wallet" : campaign?.title || "Campaign"}</dd>
            </div>
            <div>
              <dt>Payment method</dt>
              <dd>VNPay simulator</dd>
            </div>
          </dl>
        )}
        <div className={styles.actions}>
          {error && (
            <Button
              onClick={() => {
                setError("");
                setAttempt((v) => v + 1);
              }}
            >
              Check status again
            </Button>
          )}
          {result?.campaignId && (
            <Action href={"/campaigns/" + result.campaignId} tone={error ? "outline" : "blue"}>
              Back to campaign
            </Action>
          )}
          <Action
            href={wallet ? "/donations#demo-wallet" : "/donations"}
            tone={error || result?.campaignId ? "outline" : "blue"}
          >
            {wallet ? "Back to demo wallet" : "Donation history"}
          </Action>
        </div>
      </article>
      <small>Demo payment only. No real money was transferred.</small>
    </div>
  );
}

function presentation(result: Session | null, error: string) {
  if (error) return { title: "Payment unconfirmed", description: error, Icon: CircleHelp, color: "waiting" };
  if (!result || result.status === "PENDING")
    return {
      title: "Checking payment",
      description: "Waiting for VNPay to confirm your transaction.",
      Icon: Hourglass,
      color: "waiting",
    };

  const wallet = result.purpose === "WALLET_TOP_UP";
  if (result.status === "SUCCESS")
    return {
      title: wallet ? "Top-up successful" : "Thank you for giving!",
      description: wallet
        ? "The funds have been added to your demo wallet."
        : "Your donation has been added to the campaign.",
      Icon: Check,
      color: "success",
    };

  const unchanged = wallet ? "Your wallet balance hasn't changed." : "No donation was added to the campaign.";
  if (result.failureReason === "CAMPAIGN_NOT_ACCEPTING_DONATIONS")
    return {
      title: "Campaign closed",
      description: "This campaign is no longer accepting donations.",
      Icon: HeartOff,
      color: "warning",
    };
  switch (result.responseCode) {
    case "09":
      return { title: "Payment declined", description: unchanged, Icon: TriangleAlert, color: "warning" };
    case "24":
      return { title: "Payment cancelled", description: unchanged, Icon: X, color: "cancelled" };
    case "51":
      return {
        title: "Insufficient funds",
        description: "The simulated bank account didn't have enough funds. " + unchanged,
        Icon: Wallet,
        color: "warning",
      };
    case "11":
      return {
        title: "Payment expired",
        description: "The checkout session timed out. " + unchanged,
        Icon: Clock3,
        color: "expired",
      };
    default:
      return { title: "Payment unsuccessful", description: unchanged, Icon: TriangleAlert, color: "warning" };
  }
}
