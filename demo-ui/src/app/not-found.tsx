import Link from "next/link";
export default function NotFound(){return <section className="panel center max-w-xl mx-auto"><div className="eyebrow">404</div><h1 className="mb-4">Page not found</h1><p className="muted">The page you are looking for may have moved.</p><Link className="btn btn-primary" href="/campaigns">Explore campaigns</Link></section>}
