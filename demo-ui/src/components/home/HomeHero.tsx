import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { HeroArt } from "./HeroArt";
import { Reveal } from "@/components/ui/Reveal";

export function HomeHero() {
  return (
    <section className="modern-hero" aria-label="ImpactHub introduction">
      <div className="hero-grid">
        <Reveal className="hero-copy-reveal">
          <div className="hero-copy">
            <span className="eyebrow">A little help goes a long way</span>
            <h1>Be there for <em>someone.</em></h1>
            <p>Help a child get to school, lend a hand after a flood, or support a cause close to your heart. Find a story that speaks to you.</p>
            <div className="hero-cta">
              <Link className="btn btn-primary" href="/campaigns">Find a cause <ArrowRight size={17} /></Link>
              <Link className="home-inline-link" href="/campaigns/create">Start a fundraiser <ArrowRight size={15}/></Link>
            </div>
            <p className="hero-demo-note"><ShieldCheck size={16}/> Student demo. Donations use a simulated wallet.</p>
          </div>
        </Reveal>
        <Reveal className="hero-art-reveal" delay={0.12}>
          <HeroArt />
        </Reveal>
      </div>
    </section>
  );
}
