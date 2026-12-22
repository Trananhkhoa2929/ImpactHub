import { Action } from "@/rebuild/primitives";
export default function NotFound() {
  return (
    <section className="rb-container rb-section">
      <div className="rb-empty">
        <div className="rb-kicker">404</div>
        <h1>Page not found</h1>
        <p>The page may have moved.</p>
        <Action href="/campaigns" tone="blue">
          Explore campaigns
        </Action>
      </div>
    </section>
  );
}
