"use client";
import { useEffect, useState, useRef, type CSSProperties } from "react";
import { GoodGrows } from "./GoodGrows";
import Image from "next/image";
import {
  Heart,
  MessageCircle,
  HeartHandshake,
  ChartNoAxesColumnIncreasing,
  ArrowRight,
  ShieldCheck,
  Search,
  Plus,
  ChevronDown,
} from "lucide-react";
import { Action, Intro, CampaignCard, Disclosure } from "./primitives";
import { SHOW_DEMO_WALLET } from "./model";
import { useModel } from "./context";
import { HeroFriends, Friend } from "./PlayfulIllustrations";

const features = [
  {
    label: "Collect more donations",
    title: "Support causes",
    accent: "that matter.",
    kind: "yellow",
    body: "Find approved fundraisers and watch every contribution add up.",
    image: "education",
    href: "/campaigns",
    action: "Explore campaigns",
    Icon: Heart,
    tone: "var(--butter)",
    tint: "var(--butter-light)",
  },
  {
    label: "Grow your community",
    title: "Bring people",
    accent: "together.",
    kind: "blue",
    body: "Read stories, share experiences and learn from others.",
    image: "community",
    href: "/community",
    action: "Join the community",
    Icon: MessageCircle,
    tone: "var(--jade)",
    tint: "var(--jade-light)",
  },
  {
    label: "Start a fundraiser",
    title: "Turn your ideas",
    accent: "into impact.",
    kind: "orange",
    body: "Create a fundraiser and give your community a reason to rally.",
    image: "meals",
    href: "/campaigns/create",
    action: "Start a fundraiser",
    Icon: HeartHandshake,
    tone: "var(--violet)",
    tint: "var(--violet-light)",
  },
  {
    label: "Get the insights you need",
    title: "See the good",
    accent: "you do.",
    kind: "green",
    body: "Track contributions and stay connected to the causes you support.",
    image: "environment",
    href: "/donations",
    action: "View your impact",
    Icon: ChartNoAxesColumnIncreasing,
    tone: "var(--cobalt)",
    tint: "var(--cobalt-light)",
  },
] as const;
const storyPanel = {
  title: "Better",
  accent: "together.",
  kind: "yellow",
  image: "hero",
  body: "Real connections start with a story.",
  href: "/community",
  action: "Meet the community",
} as const;

function FeaturePanel({
  panel,
  heading: Heading = "h3",
}: {
  panel: (typeof features)[number] | typeof storyPanel;
  heading?: "h2" | "h3";
}) {
  return (
    <>
      <figure className="lp-frame">
        <Image
          src={`/photos/${panel.image}.webp`}
          width={650}
          height={480}
          sizes="(max-width: 767px) 88vw, 43vw"
          alt={
            panel.image === "hero"
              ? "Hands passing a box of groceries"
              : panel.image === "community"
                ? "Volunteers sorting donations"
                : ""
          }
        />
        <Friend kind={panel.kind} />
        <svg aria-hidden="true" viewBox="0 0 60 60" className="lp-glint">
          <path fill="currentColor" d="M30 0 38 22 60 30 38 38 30 60 22 38 0 30 22 22Z" />
        </svg>
      </figure>
      <div className="lp-community-copy">
        <Heading>
          {panel.title}{" "}
          <span>
            {panel.accent}
            <svg aria-hidden="true" viewBox="0 0 200 22" fill="none">
              <path
                d="M4 12Q78 -2 196 10M34 20Q105 5 180 11"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <Heart aria-hidden="true" fill="currentColor" strokeWidth={0} />
        </Heading>
        <p>{panel.body}</p>
        <Action href={panel.href} tone="blue">
          {panel.action} <ArrowRight size={18} />
        </Action>
      </div>
    </>
  );
}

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
        <FeaturePanel panel={feature} />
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
const questions = [
  {
    Icon: ShieldCheck,
    question: "Is this a real fundraising service?",
    answer: "No. ImpactHub is a student demo. No real funds are collected.",
  },
  {
    Icon: Search,
    question: "Can I browse without signing in?",
    answer: "Yes. Anyone can browse public demo campaigns and community stories.",
  },
  {
    Icon: Plus,
    question: "Can I create a fundraiser?",
    answer: "Yes. You can save a draft and submit a campaign for local demo approval.",
  },
];

function Rays() {
  return (
    <svg className="lp-rays" aria-hidden="true" viewBox="0 0 48 54" fill="none">
      <path d="M7 16L17 4M15 28L37 26M13 40L28 49" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}

function HomeClosing() {
  return (
    <div className="rb-container rb-section lp-closing">
      <section className="lp-questions" aria-labelledby="lp-faq-title">
        <div>
          <h2 id="lp-faq-title">
            Good to know.
            <Rays />
          </h2>
          <p>Quick answers to common questions about ImpactHub.</p>
          <div className="lp-helper" aria-hidden="true">
            <Friend kind="blue" />
            <span>?</span>
            <Rays />
          </div>
        </div>
        <div className="lp-answers">
          <Rays />
          {questions.map(({ Icon, question, answer }) => (
            <details key={question}>
              <summary>
                <span aria-hidden="true">
                  <Icon size={23} strokeWidth={2.5} />
                </span>
                {question}
                <ChevronDown aria-hidden="true" strokeWidth={3} />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="lp-invite">
        <h2>
          Make more{" "}
          <span>
            good happen.
            <Rays />
          </span>
        </h2>
        <Action href="/campaigns/create">
          Start a fundraiser <ArrowRight size={19} />
        </Action>
        <div aria-hidden="true">
          <Friend kind="green" />
          <Rays />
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
      <GoodGrows />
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
        <div className="rb-split equal lp-story">
          <FeaturePanel panel={storyPanel} heading="h2" />
        </div>
      </section>
      <SectionDivider />
      <HomeClosing />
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
            Find an approved campaign, {SHOW_DEMO_WALLET ? "give using a demo wallet" : "make a simulated contribution"}{" "}
            or create a fundraiser, and follow your progress. No real money is collected.
          </Disclosure>
        </div>
      </section>
      <FinalCTA />
    </>
  );
}
