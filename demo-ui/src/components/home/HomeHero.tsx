import Link from "next/link";
import { ArrowRight, ShieldCheck, Heart, Users } from "lucide-react";
import { HeroArt } from "./HeroArt";
export function HomeHero(){
 return <section className="shell modern-hero" aria-label="ImpactHub introduction"><div className="hero-grid"><div className="hero-copy"><span className="eyebrow flex"><Heart size={16}/> Small acts. Real change.</span><h1>Good grows <em>together.</em></h1><p>Discover meaningful causes, help communities thrive, and see the difference your support makes.</p><div className="hero-cta"><Link className="btn btn-primary" href="/campaigns">Explore campaigns <ArrowRight size={17}/></Link><Link className="btn btn-ghost" href="/campaigns/create">Start a campaign</Link></div></div><HeroArt/></div><div className="hero-proof"><span><ShieldCheck size={18}/> Reviewed campaigns</span><span><Heart size={18}/> Transparent giving</span><span><Users size={18}/> People supporting people</span></div></section>
}
