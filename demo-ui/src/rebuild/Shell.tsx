"use client";
import { useState, useEffect, useRef, useCallback, type ReactNode } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Heart,
  Menu,
  X,
  Search,
  UserCircle,
  Check,
  ChevronDown,
  Compass,
  BookOpen,
  HeartPulse,
  Leaf,
  LifeBuoy,
  PawPrint,
  FileText,
  MessageCircle,
  Flag,
} from "lucide-react";
import { useImpactController } from "./model";
import { ModelContext, useModel } from "./context";
import { AuthInput } from "./AuthInput";
import { Button, Action, Field, TextArea, Empty, Loading, GoogleAuthButton } from "./primitives";
import { DeskNav, FocusHeader } from "./DeskShell";
import { ModuleGate } from "./ModuleNavigation";

const publicLinks = [
  { title: "Home", href: "/" },
  { title: "Campaigns", href: "/campaigns" },
  { title: "Forum", href: "/community" },
];
const campaignLinks = [
  { title: "All campaigns", description: "Find a cause that speaks to you", href: "/campaigns", Icon: Compass },
  {
    title: "Education",
    description: "Books, classrooms and brighter futures",
    href: "/campaigns?category=Education",
    Icon: BookOpen,
  },
  {
    title: "Health",
    description: "Care, nourishment and wellbeing",
    href: "/campaigns?category=Health",
    Icon: HeartPulse,
  },
  {
    title: "Environment",
    description: "A little more green for everyone",
    href: "/campaigns?category=Environment",
    Icon: Leaf,
  },
  {
    title: "Disaster relief",
    description: "Help communities get back on their feet",
    href: "/campaigns?category=Disaster%20relief",
    Icon: LifeBuoy,
  },
  {
    title: "Animals",
    description: "Give our little friends a helping hand",
    href: "/campaigns?category=Animals",
    Icon: PawPrint,
  },
];
export function Brand() {
  return (
    <Link href="/" className="rb-brand" aria-label="ImpactHub home">
      <span className="rb-brand-mark">
        <Heart size={19} strokeWidth={2.5} />
      </span>
      ImpactHub
    </Link>
  );
}
// These dialogs have no Radix trigger, so the control that opened them gets the focus back here (NFR-07).
function useReturnFocus() {
  const opener = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      opener.current = document.activeElement as HTMLElement | null;
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      opener.current?.focus();
    },
  };
}
function Navigation() {
  const m = useModel();
  const [mobile, setMobile] = useState(false);
  const [campaignsOpen, setCampaignsOpen] = useState(false);
  const campaignButton = useRef<HTMLButtonElement>(null);
  const [forumOpen, setForumOpen] = useState(false);
  const forumButton = useRef<HTMLButtonElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearHover = () => {
    if (hoverTimer.current) {
      clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  };
  const [accountOpen, setAccountOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const returnFocus = useReturnFocus();
  const [query, setQuery] = useState("");
  const headerRef = useRef<HTMLElement>(null);
  const reset = useCallback(() => {
    if (hoverTimer.current) {
      clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
    setMobile(false);
    setAccountOpen(false);
    setCampaignsOpen(false);
    setForumOpen(false);
  }, []);
  const canOrganize = m.account.loggedIn && m.hasRole("ORGANIZER");
  const canAdmin = m.account.loggedIn && m.hasRole("ADMIN");
  const forumLinks = [
    {
      title: "Browse forum",
      description: "Read stories and join the conversation",
      href: "/community",
      Icon: MessageCircle,
    },
    ...(m.account.loggedIn
      ? [{ title: "My posts", description: "View your stories and their status", href: "/my-posts", Icon: FileText }]
      : []),
    ...(canAdmin
      ? [
          {
            title: "Reported posts",
            description: "Review and resolve community reports",
            href: "/admin/reports",
            Icon: Flag,
          },
        ]
      : []),
  ];
  const accountLinks = [
    { title: "My profile", href: "/profile" },
    ...(m.hasRole("ORGANIZER") ? [{ title: "My campaigns", href: "/my-campaigns" }] : []),
    ...(m.hasRole("DONOR") ? [{ title: "My donations", href: "/donations" }] : []),
  ];
  const items = [
    ...publicLinks,
    ...forumLinks.slice(1),
    ...(canAdmin ? [{ title: "Admin workspace", href: "/admin/campaigns" }] : []),
    ...(canOrganize ? [{ title: "Start a fundraiser", href: "/campaigns/create" }] : []),
    ...(m.account.loggedIn
      ? accountLinks
      : [
          { title: "Log in", href: "/login" },
          { title: "Sign up", href: "/register" },
        ]),
  ];
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (campaignsOpen) campaignButton.current?.focus();
        else if (forumOpen) forumButton.current?.focus();
        reset();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        reset();
        setSearch((v) => !v);
      }
    };
    const outside = (e: PointerEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) reset();
    };
    const media = window.matchMedia("(min-width:992px)");
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", outside);
    media.addEventListener("change", reset);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", outside);
      media.removeEventListener("change", reset);
    };
  }, [reset, campaignsOpen, forumOpen]);
  return (
    <>
      <header ref={headerRef} className="rb-nav">
        <Brand />
        <nav aria-label="Main navigation" className={"rb-nav-links" + (mobile ? " open" : "")}>
          <Link className="rb-nav-direct" href="/" aria-current={m.path === "/" ? "page" : undefined} onClick={reset}>
            Home
          </Link>
          <div
            className="rb-nav-campaigns"
            onMouseEnter={() => {
              if (window.matchMedia("(min-width:992px) and (hover:hover)").matches) {
                clearHover();
                hoverTimer.current = setTimeout(() => {
                  setAccountOpen(false);
                  setForumOpen(false);
                  setCampaignsOpen(true);
                }, 120);
              }
            }}
            onMouseLeave={() => {
              if (window.matchMedia("(min-width:992px) and (hover:hover)").matches) {
                clearHover();
                hoverTimer.current = setTimeout(() => setCampaignsOpen(false), 220);
              }
            }}
          >
            <button
              ref={campaignButton}
              type="button"
              className="rb-nav-direct rb-campaign-trigger"
              aria-expanded={campaignsOpen}
              aria-controls="rb-campaigns-menu"
              onClick={() => {
                clearHover();
                setAccountOpen(false);
                setForumOpen(false);
                setCampaignsOpen((v) => !v);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  clearHover();
                  setForumOpen(false);
                  setAccountOpen(false);
                  setCampaignsOpen(true);
                  requestAnimationFrame(() =>
                    document.getElementById("rb-campaigns-menu")?.querySelector<HTMLAnchorElement>("a")?.focus(),
                  );
                }
              }}
            >
              Campaigns
              <ChevronDown size={15} />
            </button>
            <div id="rb-campaigns-menu" className="rb-nav-campaign-panel" hidden={!campaignsOpen}>
              {campaignLinks.map(({ title, description, href, Icon }) => (
                <Link key={href} href={href} className="rb-campaign-menu-link" onClick={reset}>
                  <span className="rb-campaign-menu-icon">
                    <Icon size={21} />
                  </span>
                  <span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </span>
                </Link>
              ))}
            </div>
          </div>
          <div
            className="rb-nav-campaigns"
            onMouseEnter={() => {
              if (window.matchMedia("(min-width:992px) and (hover:hover)").matches) {
                clearHover();
                hoverTimer.current = setTimeout(() => {
                  setAccountOpen(false);
                  setCampaignsOpen(false);
                  setForumOpen(true);
                }, 120);
              }
            }}
            onMouseLeave={() => {
              if (window.matchMedia("(min-width:992px) and (hover:hover)").matches) {
                clearHover();
                hoverTimer.current = setTimeout(() => setForumOpen(false), 220);
              }
            }}
          >
            <button
              ref={forumButton}
              type="button"
              className="rb-nav-direct rb-campaign-trigger"
              aria-expanded={forumOpen}
              aria-controls="rb-forum-menu"
              aria-current={m.path.startsWith("/community") || m.path.startsWith("/admin/reports") ? "page" : undefined}
              onClick={() => {
                clearHover();
                setAccountOpen(false);
                setCampaignsOpen(false);
                setForumOpen((v) => !v);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  clearHover();
                  setAccountOpen(false);
                  setCampaignsOpen(false);
                  setForumOpen(true);
                  requestAnimationFrame(() =>
                    document.getElementById("rb-forum-menu")?.querySelector<HTMLAnchorElement>("a")?.focus(),
                  );
                }
              }}
            >
              Forum
              <ChevronDown size={15} />
            </button>
            <div id="rb-forum-menu" className="rb-nav-campaign-panel rb-nav-forum-panel" hidden={!forumOpen}>
              {forumLinks.map(({ title, description, href, Icon }) => (
                <Link key={href} href={href} className="rb-campaign-menu-link" onClick={reset}>
                  <span className="rb-campaign-menu-icon">
                    <Icon size={21} />
                  </span>
                  <span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </span>
                </Link>
              ))}
            </div>
          </div>
          {canAdmin && (
            <Link className="rb-nav-direct" href="/admin/campaigns" onClick={reset}>
              Admin workspace
            </Link>
          )}
          <div className="rb-nav-mobile-actions">
            {canOrganize && (
              <Action href="/campaigns/create" tone="blue">
                Start a fundraiser
              </Action>
            )}
            {!m.account.loggedIn && (
              <>
                <Action href="/login" tone="outline">
                  Log in
                </Action>
                <Action href="/register" tone="blue">
                  Sign up
                </Action>
              </>
            )}
          </div>
        </nav>
        <div className="rb-nav-actions">
          <button
            className="rb-icon"
            aria-label="Quick search (Ctrl+K)"
            onClick={() => {
              reset();
              setSearch(true);
            }}
          >
            <Search size={20} />
          </button>
          {m.account.loggedIn ? (
            <div className="rb-account">
              <button
                className="rb-icon"
                aria-label="Account menu"
                aria-expanded={accountOpen}
                aria-controls="rb-account-menu"
                onClick={() => {
                  clearHover();
                  setMobile(false);
                  setCampaignsOpen(false);
                  setForumOpen(false);
                  setAccountOpen((v) => !v);
                }}
              >
                <UserCircle size={24} />
              </button>
              {accountOpen && (
                <div id="rb-account-menu" className="rb-account-menu">
                  <p style={{ padding: 12 }}>
                    <strong>{m.account.name}</strong>
                  </p>
                  {accountLinks.map(({ title, href }) => (
                    <Link key={href} href={href} onClick={reset}>
                      {title}
                    </Link>
                  ))}
                  <button
                    onClick={() => {
                      void m.logout();
                      reset();
                    }}
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Action href="/login" tone="outline">
                Log in
              </Action>
              <Action href="/register" tone="blue">
                Sign up
              </Action>
            </>
          )}
          {canOrganize && (
            <Action href="/campaigns/create" tone="blue">
              Start a fundraiser
            </Action>
          )}
          <button
            className="rb-icon rb-nav-mobile"
            aria-label="Toggle navigation"
            aria-expanded={mobile}
            onClick={() => {
              clearHover();
              setAccountOpen(false);
              setCampaignsOpen(false);
              setForumOpen(false);
              setMobile((v) => !v);
            }}
          >
            {mobile ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </header>
      <Dialog.Root open={search} onOpenChange={setSearch}>
        <Dialog.Portal>
          <Dialog.Overlay className="rb-dialog-overlay" />
          <Dialog.Content className="rb-dialog rb-stack" {...returnFocus}>
            <Dialog.Title>Quick navigation</Dialog.Title>
            <Dialog.Description>Search for a page or action.</Dialog.Description>
            <Dialog.Close asChild>
              <button className="rb-icon" aria-label="Close search">
                <X />
              </button>
            </Dialog.Close>
            <Field label="Search pages" value={query} onChange={setQuery} />
            {items
              .filter((item) => item.title.toLowerCase().includes(query.toLowerCase()))
              .map(({ title, href }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => {
                    setSearch(false);
                    reset();
                  }}
                >
                  {title} <ArrowRight size={16} />
                </Link>
              ))}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
function Footer() {
  const m = useModel();
  return (
    <footer className="rb-footer">
      <div className="rb-wide">
        <div className="rb-footer-grid">
          <div>
            <Brand />
            <p>A space to support meaningful causes and grow together.</p>
            <small>Student demo · No real payments</small>
          </div>
          {[
            [
              "Platform",
              ["Campaigns", "/campaigns"],
              ["Start a fundraiser", "/campaigns/create"],
              ["Forum", "/community"],
            ],
            ["Your impact", ["Profile", "/profile"], ["My campaigns", "/my-campaigns"], ["Donations", "/donations"]],
            [
              "Resources",
              ["Account settings", "/profile/edit"],
              ["Campaign review", "/admin/campaigns"],
              ["Reported posts", "/admin/reports"],
              ["User management", "/admin/users"],
            ],
          ].map(([heading, ...links]) => (
            <div key={String(heading)}>
              <h4>{heading}</h4>
              {links.map((item) => {
                const [label, href] = item as string[];
                return href.startsWith("/admin/") && !m.hasRole("ADMIN") ? null : (
                  <Link key={href} href={href}>
                    {label}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
        <div className="rb-footer-bottom">ImpactHub 2026 · Student project. No real money is collected.</div>
      </div>
    </footer>
  );
}
// PA3 Table 8.7: the reason is checked on input; Send report is enabled only for 1 to 500 characters.
function ReportForm() {
  const m = useModel();
  const [touched, setTouched] = useState(false);
  const length = [...m.reportReason.trim()].length;
  const valid = length > 0 && length <= 500;
  return (
    <>
      <div className="rb-stack" onBlur={() => setTouched(true)}>
        <TextArea
          label="Reason"
          value={m.reportReason}
          onChange={(value) => {
            setTouched(true);
            m.setReportReason(value);
          }}
          error={touched && !valid ? "Write a reason of up to 500 characters." : undefined}
        />
        <small className="rb-muted">Up to 500 characters.</small>
      </div>
      <div className="rb-row">
        <Button tone="blue" disabled={!valid || m.pending} onClick={() => void m.reportPost()}>
          Send report
        </Button>
        <Button tone="outline" onClick={m.close}>
          Cancel
        </Button>
      </div>
    </>
  );
}
function Modals() {
  const m = useModel();
  const returnFocus = useReturnFocus();
  const modal = m.modal;
  const close = m.close;
  const submitAuth = () => void m.submitAuth(modal === "register");
  const confirm = () => {
    if (modal === "delete-post") void m.deletePost();
    else if (modal === "close-campaign") void m.closeCampaign();
    else if (modal === "change-role") void m.changeRole();
  };
  return (
    <Dialog.Root
      open={!!modal}
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="rb-dialog-overlay" />
        <Dialog.Content className="rb-dialog rb-stack" {...returnFocus}>
          <Dialog.Title asChild>
            <h2>
              {{
                login: "Welcome back",
                register: "Join ImpactHub",
                share: "Share a story",
                report: "Report this post",
                "edit-post": "Edit your story",
                "delete-post": "Delete post?",
                "close-campaign": "Close campaign?",
                "change-role": "Confirm role change",
              }[modal as Exclude<typeof modal, "">] || "ImpactHub"}
            </h2>
          </Dialog.Title>
          <Dialog.Description className="rb-sr">Review the information and choose an action.</Dialog.Description>
          <Dialog.Close asChild>
            <button className="rb-icon rb-dialog-close" aria-label="Close dialog">
              <X size={20} />
            </button>
          </Dialog.Close>
          {(modal === "login" || modal === "register") && (
            <>
              {modal === "register" && (
                <AuthInput label="Full name" value={m.authName} onChange={m.setAuthName} error={m.authErrors.name} />
              )}
              <AuthInput
                label="Email"
                value={m.authEmail}
                onChange={m.setAuthEmail}
                type="email"
                error={m.authErrors.email}
              />
              <AuthInput
                label="Password"
                value={m.authPass}
                onChange={m.setAuthPass}
                type="password"
                error={m.authErrors.password}
              />
              {modal === "register" && (
                <>
                  <AuthInput
                    label="Confirm password"
                    type="password"
                    value={m.authConfirm}
                    onChange={m.setAuthConfirm}
                    error={m.authErrors.confirm}
                  />
                </>
              )}
              <Button tone="blue" disabled={m.pending} onClick={submitAuth}>
                {modal === "login" ? "Log in" : "Create account"}
              </Button>
              <div className="rb-auth-divider">
                <span>or</span>
              </div>
              <GoogleAuthButton
                onClick={m.signInWithGoogle}
                disabled={m.pending}
                label={modal === "register" ? "Continue with Google" : "Sign in with Google"}
              />
              <Button tone="link" onClick={() => m.setModal(modal === "login" ? "register" : "login")}>
                {modal === "login" ? "Create an account" : "Log in"}
              </Button>
            </>
          )}
          {modal === "share" && (
            <>
              <p>Copy the link to share with your community.</p>
              <Button
                tone="blue"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      m.path.startsWith("/community")
                        ? window.location.origin + "/community/" + m.selectedPost
                        : window.location.href,
                    );
                    close();
                    m.flash("Link copied.");
                  } catch {
                    m.flash("Could not copy the link.");
                  }
                }}
              >
                Copy link
              </Button>
            </>
          )}
          {modal === "report" && <ReportForm />}
          {modal === "edit-post" && (
            <>
              <TextArea label="Post text" value={m.editBody} onChange={m.setEditBody} />
              <Button tone="blue" disabled={m.pending} onClick={() => void m.editPost()}>
                Save changes
              </Button>
            </>
          )}
          {["delete-post", "close-campaign", "change-role"].includes(modal) && (
            <>
              <p>
                {modal === "delete-post"
                  ? "This will remove the story from the demo community."
                  : modal === "close-campaign"
                    ? "This stops new contributions to the fundraiser."
                    : "Assign these roles: " + m.role.join(", ") + "?"}
              </p>
              <div className="rb-row">
                <Button tone="outline" onClick={close}>
                  Cancel
                </Button>
                <Button tone={modal === "change-role" ? "blue" : "danger"} disabled={m.pending} onClick={confirm}>
                  Confirm
                </Button>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Intercepted({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  const returnFocus = useReturnFocus();
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) router.back();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="rb-dialog-overlay" />
        <Dialog.Content className="rb-dialog rb-drawer" {...returnFocus}>
          <Dialog.Title className="rb-sr">{title}</Dialog.Title>
          <Dialog.Description className="rb-sr">Review the details.</Dialog.Description>
          <Dialog.Close asChild>
            <button className="rb-icon rb-dialog-close" aria-label="Close preview">
              <X />
            </button>
          </Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export default function Shell({ children, overlay }: { children: ReactNode; overlay?: ReactNode }) {
  const model = useImpactController(),
    path = model.path;
  const admin = path.startsWith("/admin/");
  const desk = admin || /^\/(profile(?:\/|$)|my-campaigns$|my-posts$|donations$)/.test(path);
  const focus = /^\/(login|register|campaigns\/create|community\/create)$/.test(path) || /\/donate$/.test(path);
  const protectedPage = desk || /^\/(campaigns\/create|community\/create)$/.test(path) || /\/donate$/.test(path);
  const missing =
    (/^\/(?:admin\/)?campaigns\/[^/]+/.test(path) && !path.endsWith("/create") && !model.current.id) ||
    (/^\/(?:community|admin\/reports)\/[^/]+$/.test(path) &&
      !["/community/create", "/community/search"].includes(path) &&
      !model.post) ||
    (/^\/admin\/users\/[^/]+$/.test(path) && !model.member.id);
  const denial =
    protectedPage && !model.account.loggedIn
      ? "Sign in to continue."
      : admin && !model.hasRole("ADMIN")
        ? "Administrator access required."
        : (path === "/campaigns/create" || path === "/my-campaigns") && !model.hasRole("ORGANIZER")
          ? "An organizer role is required."
          : (path === "/donations" || path.endsWith("/donate")) && !model.hasRole("DONOR")
            ? "A donor role is required."
            : "";
  const problem = !model.ready ? (
    <Loading />
  ) : model.loadError ? (
    <Empty title="Cannot connect to ImpactHub">
      <p>{model.loadError}</p>
      <Button onClick={() => void model.refresh().catch((e) => model.flash(e.message))}>Retry</Button>
    </Empty>
  ) : denial ? (
    <ModuleGate path={path}>
      <Empty title={denial}>
        <Action href={"/login?next=" + encodeURIComponent(path)}>Log in</Action>
        <Action href="/campaigns" tone="outline">
          Back to campaigns
        </Action>
      </Empty>
    </ModuleGate>
  ) : missing ? (
    <Empty title="This item is unavailable">
      <Action href="/campaigns">Back to campaigns</Action>
    </Empty>
  ) : null;

  return (
    <ModelContext.Provider value={model}>
      <div className={"rb-app" + (desk ? " rb-desk" : focus ? " rb-focus" : " rb-public")}>
        {desk ? <DeskNav admin={admin} /> : focus ? <FocusHeader /> : <Navigation key={path} />}
        <main className="rb-main" data-route={path}>
          {problem || children}
        </main>
        {!problem && overlay}
        {!desk && !focus && <Footer />}
        {model.notice && (
          <div role="status" className="rb-toast">
            <Check size={18} />
            {model.notice}
            <button className="rb-icon" aria-label="Dismiss message" onClick={() => model.setNotice("")}>
              <X size={18} />
            </button>
          </div>
        )}
        <Modals />
      </div>
    </ModelContext.Provider>
  );
}
