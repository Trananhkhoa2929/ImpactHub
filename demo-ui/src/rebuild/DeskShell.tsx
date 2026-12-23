"use client";
import Link from "next/link";
import {
  Heart,
  ArrowRight,
  UserCircle,
  Compass,
  FileText,
  ReceiptText,
  Users,
  ShieldCheck,
  Flag,
  LayoutDashboard,
} from "lucide-react";
import { useModel } from "./context";

const links = {
  admin: [
    { label: "Campaign approval", href: "/admin/campaigns", Icon: ShieldCheck },
    { label: "Reported posts", href: "/admin/reports", Icon: Flag },
    { label: "Manage users", href: "/admin/users", Icon: Users },
  ],
  personal: [
    { label: "My profile", href: "/profile", Icon: UserCircle },
    { label: "My posts", href: "/my-posts", Icon: FileText },
    { label: "My campaigns", href: "/my-campaigns", Icon: LayoutDashboard },
    { label: "My donations", href: "/donations", Icon: ReceiptText },
  ],
};
function Brand() {
  return (
    <Link href="/" className="rb-brand" aria-label="ImpactHub home">
      <span className="rb-brand-mark">
        <Heart size={19} strokeWidth={2.5} />
      </span>
      ImpactHub
    </Link>
  );
}
export function DeskNav({ admin }: { admin: boolean }) {
  const m = useModel();
  return (
    <aside className="rb-desk-sidebar">
      <Brand />
      <div className="rb-desk-label">{admin ? "ADMIN WORKSPACE" : "YOUR SPACE"}</div>
      <nav aria-label={admin ? "Admin navigation" : "Personal navigation"}>
        {links[admin ? "admin" : "personal"]
          .filter(
            ({ href }) =>
              (href !== "/my-posts" || m.account.loggedIn) &&
              (href !== "/my-campaigns" || m.hasRole("ORGANIZER")) &&
              (href !== "/donations" || m.hasRole("DONOR")),
          )
          .map(({ label, href, Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={m.path === href || m.path.startsWith(href + "/") ? "page" : undefined}
            >
              <Icon size={20} />
              <span>{label}</span>
            </Link>
          ))}
      </nav>
      <div className="rb-desk-bottom">
        <Link href="/campaigns">
          <Compass size={20} /> Explore campaigns
        </Link>
        {(admin || m.hasRole("ADMIN")) && (
          <Link href={admin ? "/profile" : "/admin/campaigns"}>
            {admin ? <UserCircle size={20} /> : <ShieldCheck size={20} />}{" "}
            {admin ? "Personal workspace" : "Admin workspace"}
          </Link>
        )}
        <div className="rb-desk-user">
          <UserCircle size={30} />
          <div>
            <strong>{m.account.name}</strong>
            <small>{m.account.role}</small>
          </div>
        </div>
      </div>
    </aside>
  );
}
export function FocusHeader() {
  return (
    <header className="rb-focus-header">
      <Brand />
      <Link href="/campaigns" className="rb-focus-exit">
        Back to site <ArrowRight size={16} />
      </Link>
    </header>
  );
}
