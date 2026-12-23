"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { money } from "@/lib/data";
import { api } from "@/rebuild/api";
import { useModel } from "@/rebuild/context";
import { Action, Button, Card, Heading } from "@/rebuild/primitives";

type Payment = {
  id: string;
  amount: string;
  purpose: "DONATION" | "WALLET_TOP_UP";
  status: "PENDING" | "SUCCESS" | "FAILED";
  checkoutUrl: string | null;
};
type Outcome = "success" | "declined" | "cancelled";

export default function Page() {
  const router = useRouter();
  const { account } = useModel();
  const ref = useSearchParams().get("ref") || "";
  const [session, setSession] = useState<Payment | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const valid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref);
  useEffect(() => {
    if (!valid) return;
    let active = true;
    void api<Payment>("/donations/sandbox/" + ref).then(
      (data) => {
        if (active) setSession(data);
      },
      (e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Payment could not be loaded.");
      },
    );
    return () => {
      active = false;
    };
  }, [ref, valid]);

  const current = session?.id === ref ? session : null;
  const canPay = current?.status === "PENDING" && Boolean(current.checkoutUrl);

  async function choose(outcome: Outcome) {
    if (!canPay || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await api<Payment>("/donations/sandbox/" + ref + "/simulate", "POST", { outcome });
      router.replace("/payments/vnpay/return?vnp_TxnRef=" + encodeURIComponent(ref));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Simulation did not complete. Try again.");
      // The payment may have expired or finished in the meantime: show its real state instead of the buttons.
      try {
        setSession(await api<Payment>("/donations/sandbox/" + ref));
      } catch {
        // Keep the last known state; the error above is already shown.
      }
      setBusy(false);
      submitting.current = false;
    }
  }

  return (
    <div className="rb-container rb-section">
      <Heading title="VNPay simulator" />
      <Card className="rb-stack">
        <p>
          <strong>ImpactHub demo only.</strong> No real money or banking details are required.
        </p>
        {!valid && <p role="alert">Invalid payment reference.</p>}
        {error && <p role="alert">{error}</p>}
        {!account.loggedIn && (
          <Action href={"/login?next=" + encodeURIComponent("/donations")} tone="blue">
            Log in
          </Action>
        )}
        {valid && !current && !error && <p role="status">Loading payment…</p>}
        {current && (
          <>
            <h2>{money(Number(current.amount))}</h2>
            <p>{current.purpose === "WALLET_TOP_UP" ? "Demo wallet top-up" : "Campaign contribution"}</p>
            {canPay ? (
              <div className="rb-row">
                <Button tone="blue" disabled={busy} onClick={() => void choose("success")}>
                  Simulate success
                </Button>
                <Button tone="outline" disabled={busy} onClick={() => void choose("declined")}>
                  Simulate decline
                </Button>
                <Button tone="danger" disabled={busy} onClick={() => void choose("cancelled")}>
                  Cancel payment
                </Button>
              </div>
            ) : current.status === "PENDING" ? (
              <p role="status">This payment session has expired.</p>
            ) : (
              <Action href={"/payments/vnpay/return?vnp_TxnRef=" + encodeURIComponent(ref)} tone="blue">
                View payment result
              </Action>
            )}
          </>
        )}
        <Action href={current?.purpose === "WALLET_TOP_UP" ? "/donations#demo-wallet" : "/donations"} tone="outline">
          Back to donations
        </Action>
      </Card>
    </div>
  );
}
