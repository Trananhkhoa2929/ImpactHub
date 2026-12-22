"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { useModel } from "./context";
import { money } from "@/lib/data";
import { Action, Button, Card, Choice, Field, Table } from "./primitives";

type TopUp = {
  id: string;
  amount: string;
  status: "PENDING" | "SUCCESS" | "FAILED";
  createdAt: string;
  expiresAt: string;
  checkoutUrl: string | null;
};
const pageSize = 5;

export function WalletTopUp() {
  const m = useModel();
  const [amount, setAmount] = useState("100000");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [items, setItems] = useState<TopUp[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [available, setAvailable] = useState<boolean | null>(null);
  const attempt = useRef<{ amount: string; id: string } | null>(null);
  const submitting = useRef(false);
  const loadVersion = useRef(0);
  const valid =
    /^\d+$/.test(amount) &&
    Number.isSafeInteger(Number(amount)) &&
    Number(amount) >= 10000 &&
    Number(amount) <= 9999999999;
  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    setLoading(true);
    try {
      const [history, gateway] = await Promise.all([
        api<{ items: TopUp[] }>("/donations/wallet/top-ups?page=" + page + "&pageSize=" + pageSize),
        api<{ available: boolean; configured: boolean }>("/donations/sandbox/settings"),
      ]);
      if (version !== loadVersion.current) return;
      setItems(history.items);
      setAvailable(gateway.available && gateway.configured);
      setHistoryError("");
    } catch (e) {
      if (version !== loadVersion.current) return;
      setHistoryError(e instanceof Error ? e.message : "Unable to load wallet activity.");
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, [page]);
  const invalidateLoad = useCallback(() => {
    loadVersion.current++;
  }, []);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) return load();
    });
    return () => {
      active = false;
      invalidateLoad();
    };
  }, [load, invalidateLoad]);

  async function submit() {
    if (!valid || submitting.current || !available) return;
    submitting.current = true;
    setPending(true);
    setError("");
    const normalized = String(Number(amount));
    if (attempt.current?.amount !== normalized) attempt.current = { amount: normalized, id: crypto.randomUUID() };
    try {
      const session = await api<TopUp>("/donations/wallet/top-ups", "POST", {
        donationId: attempt.current.id,
        amount: normalized,
      });
      if (!session.checkoutUrl) {
        attempt.current = null;
        await m.refresh();
        await load();
        throw new Error(
          session.status === "SUCCESS"
            ? "This top-up has already been credited. Start a new top-up."
            : "This payment has ended. Start a new top-up.",
        );
      }
      sessionStorage.setItem("impacthub-sandbox-id", session.id);
      window.location.assign(session.checkoutUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to start your top-up.");
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <Card className="rb-stack">
      <div id="demo-wallet" className="rb-stack">
        <h3>Demo wallet</h3>
        <p>
          Available balance: <strong>{money(m.balance)}</strong>
        </p>
        <p className="rb-muted">
          Add demo funds through the VNPay simulator. Your wallet is credited after payment confirmation. No real money
          is charged.
        </p>
        <form
          className="rb-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="rb-row">
            {[100000, 500000, 1000000].map((value) => (
              <Choice key={value} selected={Number(amount) === value} onClick={() => setAmount(String(value))}>
                {money(value)}
              </Choice>
            ))}
          </div>
          <Field
            label="Top-up amount (VND)"
            type="number"
            value={amount}
            onChange={setAmount}
            hint="From 10,000 to 9,999,999,999 VND, whole amounts only."
            blurOnWheel
          />
          {available === false && (
            <p role="status">The payment simulator is offline. Start it and refresh to enable top-ups.</p>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="rb-row">
            <Button type="submit" disabled={!valid || pending || !available}>
              {pending ? "Opening payment..." : "Top up wallet"}
            </Button>
            <Button
              tone="outline"
              disabled={loading || pending}
              onClick={() => {
                void load();
                void m.refresh().catch((e) => setHistoryError(e.message));
              }}
            >
              Refresh wallet
            </Button>
          </div>
        </form>
      </div>
      <h3>Top-up history</h3>
      {historyError && <p role="alert">{historyError}</p>}
      {loading ? (
        <p role="status">Loading top-ups...</p>
      ) : items.length ? (
        <Table
          head={["Amount", "Date", "Status", "Payment"]}
          rows={items.map((item) => [
            money(Number(item.amount)),
            new Date(item.createdAt).toLocaleString("en-GB"),
            item.status === "SUCCESS"
              ? "Credited"
              : item.status === "FAILED"
                ? "Failed"
                : item.checkoutUrl
                  ? "Pending"
                  : "Expired",
            item.checkoutUrl ? (
              <Action key={item.id} href={item.checkoutUrl} tone="link">
                Continue payment
              </Action>
            ) : (
              <span key={item.id}>{item.status === "SUCCESS" ? "Added to wallet" : "No funds added"}</span>
            ),
          ])}
        />
      ) : (
        <p className="rb-muted">No top-ups on this page.</p>
      )}
      {(page > 1 || items.length === pageSize) && (
        <div className="rb-row">
          <Button tone="outline" disabled={page === 1 || loading} onClick={() => setPage((p) => p - 1)}>
            Previous top-ups
          </Button>
          <span>Page {page}</span>
          <Button tone="outline" disabled={items.length < pageSize || loading} onClick={() => setPage((p) => p + 1)}>
            Next top-ups
          </Button>
        </div>
      )}
    </Card>
  );
}
