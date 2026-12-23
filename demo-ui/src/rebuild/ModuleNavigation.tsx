"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRight,
  Compass,
  HeartHandshake,
  MessageCircle,
  Wallet,
  UserCircle,
  LayoutDashboard,
  ShieldCheck,
  Flag,
  Users,
} from "lucide-react";
import { useModel } from "./context";
import { SHOW_DEMO_WALLET } from "./model";
import { Heading } from "./primitives";

const modules = [
  {
    title: "Campaigns",
    href: "/campaigns",
    description: "Browse approved fundraisers, view progress and contribute.",
    Icon: Compass,
  },
  {
    title: "Start a fundraiser",
    href: "/campaigns/create",
    description: "Create a draft and submit your campaign for approval.",
    Icon: HeartHandshake,
  },
  {
    title: "Community",
    href: "/community",
    description: "Read stories, share experiences and join conversations.",
    Icon: MessageCircle,
  },
  {
    title: "My campaigns",
    href: "/my-campaigns",
    description: "Edit your fundraisers and follow their review status.",
    Icon: LayoutDashboard,
  },
  {
    title: "My donations",
    href: "/donations",
    description: SHOW_DEMO_WALLET
      ? "View contribution history and your demo wallet balance."
      : "View your contribution history.",
    Icon: Wallet,
  },
  {
    title: "My profile",
    href: "/profile",
    description: "Manage your profile and account information.",
    Icon: UserCircle,
  },
];
const administration = [
  {
    title: "Campaign approval",
    href: "/admin/campaigns",
    description: "Review submitted fundraisers.",
    Icon: ShieldCheck,
  },
  { title: "Reported posts", href: "/admin/reports", description: "Review and resolve community reports.", Icon: Flag },
  {
    title: "Manage users",
    href: "/admin/users",
    description: "Review accounts and assign existing roles.",
    Icon: Users,
  },
];

export function ModuleDirectory() {
  const m = useModel();
  const list = (items: typeof modules) => (
    <div className="pf-module-list">
      {items.map(({ title, href, description, Icon }) => (
        <Link className="pf-module-item" href={href} key={href}>
          <Icon size={23} />
          <span>
            <strong>{title}</strong>
            <small>{description}</small>
          </span>
          <ArrowRight size={18} />
        </Link>
      ))}
    </div>
  );
  return (
    <section className="rb-container pf-module-directory" aria-labelledby="module-directory-title">
      <div className="pf-module-intro">
        <h2 id="module-directory-title">Explore ImpactHub.</h2>
        <p>Find a campaign, share a story, or manage your contributions.</p>
      </div>
      {list(modules)}
      {m.hasRole("ADMIN") && (
        <div className="pf-module-admin">
          <h3>Administration</h3>
          {list(administration)}
        </div>
      )}
    </section>
  );
}

export function ModuleGate({ path, children }: { path: string; children: ReactNode }) {
  const names: Record<string, string> = {
    "/campaigns/create": "Start a fundraiser",
    "/community/create": "Share a story",
    "/profile/edit": "Edit profile",
    "/profile": "My profile",
    "/my-posts": "My posts",
    "/my-campaigns": "My campaigns",
    "/donations": "My donations",
    "/admin/campaigns": "Campaign approval",
    "/admin/reports": "Reported posts",
    "/admin/users": "Manage users",
  };
  const title =
    names[path] ||
    Object.entries(names).find(([route]) => path.startsWith(route + "/"))?.[1] ||
    (path.endsWith("/donate") ? "Make a contribution" : "Your workspace");
  return (
    <div className="rb-container pf-module-gate">
      <Heading title={title} />
      {children}
    </div>
  );
}
