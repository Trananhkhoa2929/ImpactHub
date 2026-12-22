"use client";
import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/rebuild/primitives";
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="rb-container rb-section">
      <div className="rb-empty">
        <AlertCircle size={40} />
        <h1>Something went wrong</h1>
        <p>Your demo data is still stored locally. Please try again.</p>
        <Button tone="blue" onClick={reset}>
          <RotateCcw size={16} />
          Try again
        </Button>
      </div>
    </section>
  );
}
