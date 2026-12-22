"use client";
import { useEffect, useState, useRef, type CSSProperties } from "react";
import Image from "next/image";
import {
  Heart,
  MessageCircle,
  HeartHandshake,
  ChartNoAxesColumnIncreasing,
  ArrowRight,
  ShieldCheck,
  Users,
  ChevronDown,
} from "lucide-react";
import { Action, Intro, CampaignCard, Disclosure } from "./primitives";
import { useModel } from "./context";
import { HeroFriends, Friend } from "./PlayfulIllustrations";

const features = [
  {
    label: "Collect more donations",
    title: "Support causes that matter.",
    body: "Find approved fundraisers and watch every contribution add up.",
    image: "education",
    href: "/campaigns",
    action: "Explore campaigns",
    Icon: Heart,
    tone: "var(--butter)",
    tint: "var(--butter-light)",
    points: ["Find a meaningful cause", "Review goals and progress", "Give using a demo wallet"],
  },
  {
    label: "Grow your community",
    title: "Bring people together.",
    body: "Read stories, share experiences and learn from others.",
    image: "community",
    href: "/community",
    action: "Join the community",
    Icon: MessageCircle,
    tone: "var(--jade)",
    tint: "var(--jade-light)",
    points: ["Connect through stories", "Join conversations", "Share your experience"],
  },
  {
    label: "Start a fundraiser",
    title: "Turn your ideas into impact.",
    body: "Create a fundraiser and give your community a reason to rally.",
    image: "meals",
    href: "/campaigns/create",
    action: "Start a fundraiser",
    Icon: HeartHandshake,
    tone: "var(--violet)",
    tint: "var(--violet-light)",
    points: ["Tell your story", "Set a fundraising goal", "Submit for demo review"],
  },
  {
    label: "Get the insights you need",
    title: "See the good you do.",
    body: "Track contributions and stay connected to the causes you support.",
    image: "environment",
    href: "/donations",
    action: "View your impact",
    Icon: ChartNoAxesColumnIncreasing,
    tone: "var(--cobalt)",
    tint: "var(--cobalt-light)",
    points: ["Review contribution history", "Track fundraising progress", "Manage your profile"],
  },
];
function Showcase() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => setActive((i) => (i + 1) % features.length), 5000);
    return () => clearTimeout(timer);
  }, [active, paused]);
  const feature = features[active];
  return (
    <section
      className="rb-container rb-showcase"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
      }}
      aria-label="Platform features"
    >
      <div className="rb-tabs" role="tablist">
        {features.map(({ label, Icon, tone, tint }, i) => (
          <button
            key={label}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={"feature-tab-" + i}
            className="rb-feature-tab"
            role="tab"
            aria-selected={active === i}
            aria-controls="feature-panel"
            tabIndex={active === i ? 0 : -1}
            style={{ "--tone": tone, "--tint": tint } as CSSProperties}
            onClick={() => setActive(i)}
            onKeyDown={(e) => {
              if (["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) {
                e.preventDefault();
                const next = e.key === "Home" ? 0 : e.key === "End" ? 3 : (i + (e.key === "ArrowRight" ? 1 : 3)) % 4;
                setActive(next);
                refs.current[next]?.focus();
              }
            }}
          >
            <Icon size={30} />
            {label}
          </button>
        ))}
      </div>
      <div
        key={active}
        id="feature-panel"
        role="tabpanel"
        aria-labelledby={"feature-tab-" + active}
        className="rb-feature-body"
        style={{ "--tint": feature.tint } as CSSProperties}
      >
        <Image
          src={"/photos/" + feature.image + ".webp"}
          width={650}
          height={430}
          alt="Illustrative community photograph"
        />
        <div>
          <h3>{feature.title}</h3>
          <p>{feature.body}</p>
          <Disclosure label="Explore the features" compact>
            <ul>
              {feature.points.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </Disclosure>
          <Action href={feature.href} tone="blue">
            {feature.action} <ArrowRight size={18} />
          </Action>
        </div>
      </div>
    </section>
  );
}
function SectionDivider() {
  return <div className="rb-container lp-section-divider" aria-hidden="true" />;
}
function FinalCTA() {
  return (
    <div className="rb-container rb-section">
      <section className="rb-cta lp-final-cta">
        <div>
          <h2>Make more good happen.</h2>
        </div>
        <Action href="/campaigns/create">
          Start a fundraiser <ArrowRight size={18} />
        </Action>
        <div className="lp-cta-art" aria-hidden="true">
          <Friend kind="green" />
        </div>
      </section>
    </div>
  );
}
export function Home() {
  const m = useModel();
  return (
    <>
      <section className="rb-container rb-hero">
        <HeroFriends />
        <div className="rb-hero-copy">
          <h1>Where changemakers come together</h1>
          <p>Give with purpose. Grow your impact.</p>
          <div className="pf-hero-actions">
            <Action href="/campaigns" tone="blue">
              Find a cause
            </Action>
            <Action href="/campaigns/create" tone="link">
              Start a fundraiser <ArrowRight size={18} />
            </Action>
          </div>
        </div>
      </section>
      <Showcase />
      <SectionDivider />
      <section className="rb-container rb-section rb-principles">
        <Intro title="Good grows together." />
        <div className="rb-principle-row">
          {[
            {
              Icon: ShieldCheck,
              title: "Give with confidence",
              desc: "Explore approved campaigns and transparent goals.",
              tint: "var(--butter-light)",
              href: "/campaigns",
            },
            {
              Icon: Users,
              title: "Find your people",
              desc: "Share experiences and support your community.",
              tint: "var(--jade-light)",
              href: "/community",
            },
            {
              Icon: Heart,
              title: "Make an impact",
              desc: "See how a simulated contribution makes a difference.",
              tint: "var(--violet-light)",
              href: "/donations",
            },
          ].map(({ Icon, title, desc, tint, href }) => (
            <details key={title} className="rb-principle" style={{ "--tint": tint } as CSSProperties}>
              <summary>
                <Icon size={36} />
                <h3>{title}</h3>
                <ChevronDown size={20} />
              </summary>
              <div>
                <p>{desc}</p>
                <Action href={href} tone="link">
                  Explore <ArrowRight size={16} />
                </Action>
              </div>
            </details>
          ))}
        </div>
      </section>
      <section className="rb-wide rb-section">
        <Intro title="Find your campaign." />
        <div className="rb-grid">
          {m.campaigns
            .filter((c) => c.status === "Approved")
            .slice(0, 3)
            .map((c) => (
              <CampaignCard key={c.id} campaign={c} />
            ))}
        </div>
        <div className="rb-center" style={{ marginTop: 32 }}>
          <Action href="/campaigns" tone="outline">
            Explore all campaigns <ArrowRight size={18} />
          </Action>
        </div>
      </section>
      <SectionDivider />
      <section className="rb-container rb-section">
        <div className="rb-split equal">
          <Image
            src="/photos/community.webp"
            width={650}
            height={440}
            className="rb-cover"
            alt="Volunteers sorting supplies"
          />
          <div className="rb-stack">
            <h2>Better together.</h2>
            <p>Real connections start with a story.</p>
            <Action href="/community" tone="link">
              Meet the community <ArrowRight size={18} />
            </Action>
          </div>
        </div>
      </section>
      <SectionDivider />
      <section className="rb-container rb-section rb-split lp-faq-section" aria-labelledby="lp-faq-title">
        <div className="lp-faq-intro">
          <h2 id="lp-faq-title">Good to know.</h2>
          <div className="lp-faq-mascot" aria-hidden="true">
            <Friend kind="blue" />
            <span className="lp-faq-bubble">?</span>
          </div>
        </div>
        <div className="rb-faq">
          {[
            ["Is this a real fundraising service?", "No. ImpactHub is a student demo. No real funds are collected."],
            ["Can I browse without signing in?", "Yes. Anyone can browse public demo campaigns and community stories."],
            ["Can I create a fundraiser?", "Yes. You can save a draft and submit a campaign for local demo approval."],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <FinalCTA />
    </>
  );
}
export function About() {
  return (
    <>
      <section className="rb-about">
        <div className="rb-container">
          <div className="rb-kicker">Meet ImpactHub</div>
          <h1>
            Good things <em>grow together.</em>
          </h1>
          <p>A community built around giving.</p>
          <Action href="/campaigns" tone="blue">
            Find your cause <ArrowRight size={18} />
          </Action>
        </div>
      </section>
      <section className="rb-container rb-section rb-about-editorial">
        <Image
          src="/photos/community.webp"
          width={1040}
          height={600}
          className="rb-cover"
          alt="Volunteers working together"
        />
        <div className="rb-stack">
          <h2>People first. Always.</h2>
          <Disclosure label="Our purpose">
            ImpactHub is a student project exploring how fundraising can connect caring people with meaningful causes.
          </Disclosure>
          <Disclosure label="What guides us">
            Purpose, transparency and community. Discover causes that matter, see their progress and share what you
            learn.
          </Disclosure>
          <Disclosure label="How it works">
            Find an approved campaign, give using a simulated wallet or create a fundraiser, and follow your progress.
            No real money is collected.
          </Disclosure>
        </div>
      </section>
      <FinalCTA />
    </>
  );
}
