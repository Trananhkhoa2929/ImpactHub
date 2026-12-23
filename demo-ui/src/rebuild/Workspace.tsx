"use client";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, ShieldCheck, UserCircle, Wallet, ArrowRight, Check, Flag, EyeOff, Trash2, Users } from "lucide-react";
import { WalletTopUp } from "./WalletTopUp";
import { useModel } from "./context";
import { SHOW_DEMO_WALLET } from "./model";
import { AuthInput } from "./AuthInput";
import type { Campaign } from "./types";
import { WelcomeIllustration } from "./PlayfulIllustrations";
import { money } from "@/lib/data";
import { artwork, formatDate, formatDateTime, pct } from "@/lib/presentation";
import {
  Action,
  Button,
  Back,
  Avatar,
  Badge,
  Card,
  Choice,
  Empty,
  Field,
  TextArea,
  Select,
  Heading,
  Progress,
  Stats,
  Table,
  Disclosure,
  GoogleAuthButton,
  longText,
} from "./primitives";

function Workspace({ children, administrator = false }: { children: ReactNode; administrator?: boolean }) {
  return <div className={"rb-desk-content" + (administrator ? " admin" : "")}>{children}</div>;
}
export function Auth() {
  const m = useModel();
  const signup = m.path === "/register";
  function submit() {
    void m.submitAuth(signup);
  }
  return (
    <div className="rb-container rb-auth">
      <aside className="rb-auth-art">
        <h2>Give with purpose.</h2>
        <WelcomeIllustration />
      </aside>
      <form
        className="rb-auth-form rb-stack"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h1>{signup ? "Create your account" : "Welcome back."}</h1>
        <p>{signup ? "Join a community of people who care." : "Log in to continue your impact journey."}</p>
        {signup && (
          <AuthInput label="Your name" value={m.authName} onChange={m.setAuthName} error={m.authErrors.name} />
        )}
        <AuthInput
          label="Email address"
          type="email"
          value={m.authEmail}
          onChange={m.setAuthEmail}
          error={m.authErrors.email}
        />
        <AuthInput
          label="Password"
          type="password"
          value={m.authPass}
          onChange={m.setAuthPass}
          error={m.authErrors.password}
          hint={signup ? "At least 8 characters including a number." : undefined}
        />
        {signup && (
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
        <Button tone="blue" type="submit" disabled={m.pending}>
          {signup ? "Create account" : "Log in"}
        </Button>
        <div className="rb-auth-divider">
          <span>or</span>
        </div>
        <GoogleAuthButton
          onClick={m.signInWithGoogle}
          disabled={m.pending}
          label={signup ? "Continue with Google" : "Sign in with Google"}
        />
        <Action href={signup ? "/login" : "/register"} tone="outline">
          {signup ? "Already have an account? Log in" : "New here? Create an account"}
        </Action>
        <small className="rb-muted">Student demo only. Use test credentials, not a real password.</small>
      </form>
    </div>
  );
}
export function Profile() {
  const m = useModel();
  return (
    <Workspace>
      <section className="rb-profile-banner">
        <div className="rb-profile-identity">
          <Avatar big name={m.account.name} />
          <div>
            <div className="rb-kicker">Your space</div>
            <h1>Hi, {m.account.name}.</h1>
            <span>{m.account.role}</span>
          </div>
        </div>
        <Action href="/profile/edit" tone="outline">
          Edit profile
        </Action>
      </section>
      <div
        className="rb-profile-bento"
        style={
          !m.hasRole("DONOR") || !m.hasRole("ORGANIZER")
            ? { gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,280px),1fr))" }
            : undefined
        }
      >
        {m.hasRole("DONOR") && (
          <section className="rb-profile-wallet">
            {SHOW_DEMO_WALLET ? (
              <>
                <Wallet size={32} />
                <p>Demo wallet</p>
                <strong className="rb-money">{money(m.balance)}</strong>
                <Action href="/donations#demo-wallet" tone="outline">
                  Top up wallet
                </Action>
              </>
            ) : (
              <>
                <Heart size={32} />
                <p>My contributions</p>
                <strong className="rb-money">{money(m.donations.reduce((n, d) => n + d.amount, 0))}</strong>
              </>
            )}
            <Action href="/donations" tone="link">
              View donations <ArrowRight size={18} />
            </Action>
          </section>
        )}
        {m.hasRole("ORGANIZER") && (
          <section className="rb-profile-giving">
            <Heart size={32} />
            <p>My campaigns</p>
            <strong className="rb-money">{m.ownCampaigns.length}</strong>
            <Action href="/my-campaigns" tone="link">
              Manage campaigns <ArrowRight size={18} />
            </Action>
          </section>
        )}
        <section className="rb-profile-about">
          <h3>My profile</h3>
          <p>{m.account.email}</p>
          <Disclosure label="About me">{m.account.bio || "Add a few words about yourself."}</Disclosure>
          <p className="rb-small rb-muted">Google account: {m.googleLinked ? "Connected" : "Not connected"}</p>
          {!m.googleLinked && (
            <GoogleAuthButton onClick={m.linkGoogle} disabled={m.pending} label="Connect Google account" />
          )}
          <Button
            tone="outline"
            disabled={m.pending}
            onClick={() => {
              void m.logout();
            }}
          >
            Log out
          </Button>
        </section>
      </div>
    </Workspace>
  );
}
export function ProfileEdit() {
  const m = useModel();
  const [draft, setDraft] = useState<Partial<Pick<typeof m.account, "name" | "email" | "bio">>>({});
  const name = draft.name ?? m.account.name,
    email = draft.email ?? m.account.email,
    bio = draft.bio ?? m.account.bio;
  return (
    <Workspace>
      <div className="rb-form">
        <Back href="/profile">Back to profile</Back>
        <Heading title="Edit profile" />
        <Card className="rb-stack">
          <Field label="Full name" value={name} onChange={(v) => setDraft((d) => ({ ...d, name: v }))} />
          <Field label="Email" type="email" value={email} onChange={(v) => setDraft((d) => ({ ...d, email: v }))} />
          <TextArea label="Short bio" value={bio} onChange={(v) => setDraft((d) => ({ ...d, bio: v }))} />
          <div className="rb-row">
            <Button
              tone="blue"
              onClick={() => {
                if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
                  return m.flash("Enter a valid name and email.");
                void m.saveProfile(name.trim(), email.trim(), bio);
              }}
            >
              Save changes
            </Button>
            <Action href="/profile" tone="outline">
              Cancel
            </Action>
          </div>
        </Card>
      </div>
    </Workspace>
  );
}
// FR-04.2, BR-15: the administrator's reason is shown while the campaign is Rejected.
function RejectionReason({ campaign: c, maxWidth }: { campaign: Campaign; maxWidth: number }) {
  return c.status === "Rejected" && c.reviewReason ? (
    <p className="rb-small" style={{ maxWidth, whiteSpace: "pre-line" }}>
      <strong>Reason for rejection:</strong> {c.reviewReason}
    </p>
  ) : null;
}
// UC-11 step 4: only the actions that BR-09 allows in the current status are offered.
export function MyCampaigns() {
  const m = useModel();
  const status = m.status || "All";
  const rows = m.ownCampaigns.filter(
    (c) => (status === "All" || c.status === status) && c.title.toLowerCase().includes(m.search.toLowerCase()),
  );
  return (
    <Workspace>
      <Heading title="My campaigns" />
      <div className="rb-stack">
        <div className="rb-between">
          <h3>Campaign overview</h3>
          <Button onClick={() => m.auth() && m.go("/campaigns/create")}>Start a campaign</Button>
        </div>
        <Stats
          items={[
            { label: "Your campaigns", value: String(m.ownCampaigns.length) },
            { label: "Pending review", value: String(m.ownCampaigns.filter((c) => c.status === "Pending").length) },
            { label: "Total raised", value: money(m.ownCampaigns.reduce((n, c) => n + c.raised, 0)) },
          ]}
        />
        <Card className="rb-stack">
          <div className="rb-filter">
            <Field label="Search campaigns" value={m.search} onChange={m.setSearch} />
            <Select
              label="Status"
              value={status}
              onChange={m.setStatus}
              options={["All", "Draft", "Pending", "Approved", "Rejected", "Closed"]}
            />
          </div>
          {rows.length ? (
            <div className="rb-own-list">
              {rows.map((c) => (
                <article className="rb-own-item" key={c.id}>
                  {/* The title is the named link; the photo repeats it for the mouse only. */}
                  <Link href={"/campaigns/" + c.id} aria-hidden="true" tabIndex={-1}>
                    <Image src={c.image || artwork(c)} unoptimized={!!c.image} width={160} height={100} alt="" />
                  </Link>
                  <div className="rb-stack" style={{ gap: 8 }}>
                    <Link className="rb-card-title" href={"/campaigns/" + c.id}>
                      {c.title}
                    </Link>
                    <Badge>{c.status}</Badge>
                    <RejectionReason campaign={c} maxWidth={480} />
                    <Progress campaign={c} />
                    <small>
                      {money(c.raised)} raised of {c.goal ? money(c.goal) + " / " + pct(c) + "%" : "no goal yet"}
                    </small>
                    <small className="rb-muted">End date: {c.endDate ? formatDate(c.endDate) : "not set"}</small>
                  </div>
                  <div className="rb-row">
                    {["Draft", "Rejected", "Approved"].includes(c.status) && (
                      <Button tone="outline" onClick={() => m.openCampaignEdit(c)}>
                        Edit
                      </Button>
                    )}
                    {c.status === "Approved" && (
                      <Button
                        tone="link"
                        onClick={() => {
                          m.setSelectedCampaign(c.id);
                          m.setModal("close-campaign");
                        }}
                      >
                        Close
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Empty title="No campaigns found">
              <Action href="/campaigns/create">Start a campaign</Action>
            </Empty>
          )}
        </Card>
      </div>
    </Workspace>
  );
}
export function DonationHistory() {
  const m = useModel();
  return (
    <Workspace>
      <Heading title="My donations" />
      <div className="rb-stack">
        <Stats
          items={[
            { label: "Total contributed", value: money(m.donations.reduce((n, d) => n + d.amount, 0)) },
            { label: "Campaigns supported", value: String(new Set(m.donations.map((d) => d.campaign)).size) },
            { label: "Contributions", value: String(m.donations.length) },
            ...(SHOW_DEMO_WALLET ? [{ label: "Demo wallet", value: money(m.balance) }] : []),
          ]}
        />
        {SHOW_DEMO_WALLET && <WalletTopUp />}
        <Card className="rb-stack">
          <h3>Contribution history</h3>
          {m.donations.length ? (
            <Table
              head={["Campaign", "Amount", "Date", "Method", "Status"]}
              rows={m.donations.map((d) => [
                <Link key="campaign" href={"/campaigns/" + d.campaign}>
                  {d.campaignTitle || m.campaigns.find((c) => c.id === d.campaign)?.title || "Campaign " + d.campaign}
                </Link>,
                money(d.amount),
                formatDateTime(d.date),
                d.method === "SANDBOX_GATEWAY"
                  ? "VNPay simulator"
                  : SHOW_DEMO_WALLET
                    ? "Demo wallet"
                    : "Simulated balance (legacy)",
                <Badge key="status">Successful</Badge>,
              ])}
            />
          ) : (
            <Empty title="Your impact starts here" />
          )}
          <Action href="/campaigns" tone="outline">
            Explore campaigns
          </Action>
          <small className="rb-muted">All donations are simulated.</small>
        </Card>
      </div>
    </Workspace>
  );
}
// UC-12: the queue opens on the pending campaigns; the filter still reaches the decided ones.
export function CampaignApproval() {
  const m = useModel();
  const status = m.status || "Pending";
  const rows = m.campaigns.filter(
    (c) =>
      (status === "All" || c.status === status) &&
      (c.title + c.organizer).toLowerCase().includes(m.search.toLowerCase()),
  );
  return (
    <Workspace administrator>
      <Heading title="Campaign approval" />
      <div className="rb-stack">
        <Stats
          items={["Pending", "Approved", "Rejected"].map((x) => ({
            label: x,
            value: String(m.campaigns.filter((c) => c.status === x).length),
          }))}
        />
        <Card className="rb-stack rb-data-surface">
          <h3>Review queue</h3>
          <div className="rb-filter">
            <Field label="Search campaign or organizer" value={m.search} onChange={m.setSearch} />
            <Select
              label="Status"
              value={status}
              onChange={m.setStatus}
              options={["Pending", "Approved", "Rejected", "All"]}
            />
          </div>
          {rows.length ? (
            <Table
              head={["Campaign", "Organizer", "Goal", "Status", "Action"]}
              rows={rows.map((c) => [
                c.title,
                c.organizer,
                money(c.goal),
                <div key="status">
                  <Badge>{c.status}</Badge>
                  <RejectionReason campaign={c} maxWidth={200} />
                </div>,
                <Button
                  key="review"
                  tone="link"
                  disabled={c.status !== "Pending" || c.ownerId === m.account.id}
                  onClick={() => void m.openReview(c.id)}
                >
                  Review
                </Button>,
              ])}
            />
          ) : (
            <Empty title="No campaigns match" />
          )}
        </Card>
      </div>
    </Workspace>
  );
}
// UC-13: no outcome is chosen at first. Cancel (A1) drops the choice and leaves the submitted details on the screen.
export function CampaignDecision() {
  const m = useModel();
  const c = m.current;
  const [outcome, setOutcome] = useState<"" | "Approved" | "Rejected">("");
  const [reason, setReason] = useState("");
  // A page that was left is kept by Next.js (cacheComponents); an old choice must not be there when the review opens again.
  useEffect(
    () => () => {
      setOutcome("");
      setReason("");
    },
    [],
  );
  const missingReason = outcome === "Rejected" && !reason.trim();
  const selected = (value: string) => outcome === value && <small aria-hidden="true">Selected</small>;
  return (
    <div className="rb-container rb-section">
      <Back href="/admin/campaigns">Back to review queue</Back>
      <Heading kicker="Review a fundraiser" title={c.title} description={"Organized by " + c.organizer} />
      <div className="rb-split">
        <Card className="rb-stack">
          {c.summary && <p>{c.summary}</p>}
          <Disclosure label="Read campaign story">
            <p className="rb-story">{c.story}</p>
          </Disclosure>
          <p>
            <strong>Goal:</strong> {money(c.goal)}
          </p>
          {c.endDate && (
            <p>
              <strong>End date:</strong> {formatDate(c.endDate)}
            </p>
          )}
          <Badge>{c.status}</Badge>
          <h3>Choose an outcome</h3>
          <Choice selected={outcome === "Approved"} onClick={() => setOutcome("Approved")}>
            <Check size={20} /> Approve campaign {selected("Approved")}
          </Choice>
          <Choice selected={outcome === "Rejected"} onClick={() => setOutcome("Rejected")}>
            <Flag size={20} /> Reject campaign {selected("Rejected")}
          </Choice>
          {outcome === "Rejected" && <TextArea label="Reason for rejection *" value={reason} onChange={setReason} />}
          {outcome && c.status === "Pending" && (
            <div role="status">
              <p>
                <strong>Status change:</strong> Pending Approval → {outcome}
              </p>
              {missingReason && (
                <p className="rb-small rb-muted">Explain what must be corrected before resubmission.</p>
              )}
            </div>
          )}
          <div className="rb-row">
            <Button
              tone="blue"
              disabled={m.pending || !outcome || missingReason}
              onClick={() => {
                if (outcome) void m.reviewCampaign(c.id, outcome, reason);
              }}
            >
              Confirm decision
            </Button>
            {outcome && (
              <Button
                tone="outline"
                onClick={() => {
                  setOutcome("");
                  setReason("");
                }}
              >
                Cancel
              </Button>
            )}
          </div>
        </Card>
        <Card tint="var(--butter-light)" className="rb-stack">
          <ShieldCheck size={30} />
          <h3>Campaign preview</h3>
          <Image
            src={c.image || artwork(c)}
            unoptimized={!!c.image}
            width={480}
            height={300}
            className="rb-cover"
            alt={c.title}
          />
          <Disclosure label="Review guidance">
            Approval makes a campaign visible in the demo. Rejection returns it to the organizer.
          </Disclosure>
        </Card>
      </div>
    </div>
  );
}
export function ReportList() {
  const m = useModel();
  const rows = m.posts.filter((p) => p.openReport);
  return (
    <Workspace administrator>
      <Heading title="Reported posts" />
      <Card className="rb-stack rb-data-surface">
        <h3>Reports awaiting review</h3>
        {rows.length ? (
          <Table
            head={["Report", "Post / author", "Reason", "Status", "Action"]}
            rows={rows.map((p) => [
              "RPT-" + p.id,
              <div key="post">
                <strong>{longText(p.title)}</strong>
                <p>{p.author}</p>
              </div>,
              m.reportReasons[p.id] || "Community report",
              <Badge key="status">{p.status === "Deleted" ? "Deleted" : p.hidden ? "Hidden" : "Public"}</Badge>,
              <Action key="action" href={"/admin/reports/" + p.id} tone="link">
                Review
              </Action>,
            ])}
          />
        ) : (
          <Empty title="All caught up." />
        )}
      </Card>
    </Workspace>
  );
}
export function ReportDetail() {
  const m = useModel();
  const [action, setAction] = useState<"dismiss" | "hide" | "remove">("dismiss");
  const p = m.post;
  const id = m.path.startsWith("/admin/reports/") ? p?.id : undefined;
  const openReport = useEffectEvent((id: string) => void m.openReport(id));
  useEffect(() => {
    if (id) openReport(id);
  }, [id]);
  if (!p || p.status === "Deleted") return <Empty title="This reported post is no longer available" />;
  return (
    <div className="rb-container rb-section">
      <Back href="/admin/reports">Back to reported posts</Back>
      <Heading title="Review report" />
      <div className="rb-split">
        <Card className="rb-stack">
          <h3>{p.title}</h3>
          <p>By {p.author}</p>
          <Disclosure label="Read reported post">
            <p className="rb-story">{p.body}</p>
          </Disclosure>
          <p className="rb-story">
            <strong>Reason:</strong> {m.reportReasons[p.id] || "Community report"}
          </p>
        </Card>
        <Card className="rb-stack">
          <h3>Choose an action</h3>
          <Choice selected={action === "dismiss"} onClick={() => setAction("dismiss")}>
            <Check /> Keep the post
          </Choice>
          <Choice selected={action === "hide"} onClick={() => setAction("hide")}>
            <EyeOff /> Hide post
          </Choice>
          <Choice selected={action === "remove"} onClick={() => setAction("remove")}>
            <Trash2 /> Remove post
          </Choice>
          <Button
            tone={action === "remove" ? "danger" : "blue"}
            onClick={() => {
              void m.moderatePost(p.id, action);
            }}
          >
            Confirm action
          </Button>
          <Action href="/admin/reports" tone="outline">
            Cancel
          </Action>
        </Card>
      </div>
    </div>
  );
}
export function UsersList() {
  const m = useModel();
  const status = m.status || "All";
  const rows = m.members.filter(
    (x) =>
      (status === "All" || x.roles.includes(status.toUpperCase())) &&
      (x.name + x.email).toLowerCase().includes(m.search.toLowerCase()),
  );
  return (
    <Workspace administrator>
      <Heading title="Manage users" />
      <Card className="rb-stack">
        <div className="rb-filter">
          <Field label="Search by name or email" value={m.search} onChange={m.setSearch} />
          <Select
            label="Role"
            value={status}
            onChange={m.setStatus}
            options={["All", "Admin", "Organizer", "Donor", "Volunteer"]}
          />
        </div>
        {rows.length ? (
          <Table
            head={["User", "Email", "Role", "Action"]}
            rows={rows.map((x) => [
              <div key="user" className="rb-row">
                <Avatar name={x.name} />
                {x.name}
              </div>,
              <span key="email">
                {longText(x.email.split("@")[0])}
                <wbr />@{x.email.split("@")[1]}
              </span>,
              <div key="role" className="rb-row" style={{ flexWrap: "wrap" }}>
                {x.roles.map((r) => (
                  <Badge key={r}>{r[0] + r.slice(1).toLowerCase()}</Badge>
                ))}
              </div>,
              <Action key="action" href={"/admin/users/" + x.id} tone="link">
                Manage
              </Action>,
            ])}
          />
        ) : (
          <Empty title="No matching accounts" />
        )}
        <small>
          Showing {rows.length} of {m.members.length} demo accounts.
        </small>
      </Card>
    </Workspace>
  );
}
export function UserDetail() {
  const m = useModel();
  const x = m.member;
  const [draft, setDraft] = useState<string[] | null>(null);
  const role = draft ?? x.roles;
  return (
    <div className="rb-container rb-section">
      <Back href="/admin/users">Back to user management</Back>
      <Heading title="Account detail" />
      <div className="rb-split">
        <Card tint="var(--violet-light)" className="rb-stack">
          <Avatar name={x.name} big />
          <h3>{x.name}</h3>
          <p>{x.email}</p>
          <div className="rb-row" style={{ flexWrap: "wrap" }}>
            {x.roles.map((r) => (
              <Badge key={r}>{r[0] + r.slice(1).toLowerCase()}</Badge>
            ))}
          </div>
        </Card>
        <Card className="rb-stack">
          <h3>Assign roles</h3>
          {[
            { name: "Donor", Icon: Heart },
            { name: "Organizer", Icon: UserCircle },
            { name: "Admin", Icon: ShieldCheck },
            { name: "Volunteer", Icon: Users },
          ].map(({ name, Icon }) => (
            <Choice
              key={name}
              selected={role.includes(name.toUpperCase())}
              onClick={() =>
                setDraft(
                  role.includes(name.toUpperCase())
                    ? role.filter((r) => r !== name.toUpperCase())
                    : [...role, name.toUpperCase()],
                )
              }
            >
              <Icon size={22} />
              {name}
            </Choice>
          ))}
          <Button
            tone="blue"
            disabled={!role.length || m.pending}
            onClick={() => {
              m.setRole(role);
              m.setSelectedMember(x.id);
              m.setModal("change-role");
            }}
          >
            Save changes
          </Button>
          <Action href="/admin/users" tone="outline">
            Cancel
          </Action>
        </Card>
      </div>
    </div>
  );
}
