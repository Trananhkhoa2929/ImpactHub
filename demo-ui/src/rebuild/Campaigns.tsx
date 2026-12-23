"use client";
import { BrowseHeader, BrowseSearch, BrowseSort } from "./BrowseHeader";
import Image from "next/image";
import { useEffect, useState } from "react";
import { ArrowRight, Heart, Share2, ShieldCheck, Users, Check, Wallet, ReceiptText } from "lucide-react";
import { categories, money } from "@/lib/data";
import { artwork, formatDate, formatDateTime, hasProgress, pct } from "@/lib/presentation";
import { useModel } from "./context";
import { SHOW_DEMO_WALLET, SHOW_VNPAY_DONATION } from "./model";
import type { Campaign } from "./types";
import {
  Action,
  Button,
  Back,
  Badge,
  Card,
  CampaignCard,
  Choice,
  Empty,
  Field,
  Heading,
  TextArea,
  Upload,
  Select,
  Progress,
  Stats,
  Table,
  Disclosure,
} from "./primitives";

export function CampaignList() {
  const m = useModel();
  const shown = m.expanded ? m.visibleCampaigns : m.visibleCampaigns.slice(0, 6);
  return (
    <>
      <BrowseHeader />
      <section className="rb-wide rb-section">
        <div className="browse-filter">
          <BrowseSearch placeholder="Search by cause or organizer" />
          <BrowseSort />
        </div>
        <div className="rb-chips">
          {categories.map((c) => (
            <button className="rb-chip" key={c} aria-pressed={m.category === c} onClick={() => m.setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
        {shown.length ? (
          <div className="rb-grid">
            {shown.map((c) => (
              <CampaignCard campaign={c} key={c.id} />
            ))}
          </div>
        ) : (
          <Empty title="No campaigns match your search">
            <Button
              tone="outline"
              onClick={() => {
                m.setSearch("");
                m.setCategory("All");
              }}
            >
              Clear filters
            </Button>
          </Empty>
        )}
        {m.visibleCampaigns.length > 6 && !m.expanded && (
          <div className="rb-center" style={{ marginTop: 32 }}>
            <Button tone="outline" onClick={() => m.setExpanded(true)}>
              Load more campaigns
            </Button>
          </div>
        )}
        <p className="rb-muted rb-small" style={{ marginTop: 24 }}>
          Illustrative photographs and sample campaigns. All donations are simulated.
        </p>
      </section>
    </>
  );
}
// PA3 Table 6.2.6 #3, BR-09, BR-10: Donate now is offered only while the campaign is Approved.
function DonorsFailed() {
  return <p role="alert">The donor list could not be loaded. Refresh the page to try again.</p>;
}
function FundingCard() {
  const m = useModel();
  const c = m.current;
  return (
    <Card className="rb-stack rb-sticky">
      <p className="rb-money">{money(c.raised)}</p>
      <p className="rb-muted">raised of {money(c.goal)}</p>
      <Progress campaign={c} />
      <div className="rb-between">
        {hasProgress(c) && <strong>{pct(c)}% funded</strong>}
        <small>{c.days} days left</small>
      </div>
      {c.endDate && <small className="rb-muted">End date: {formatDate(c.endDate)}</small>}
      <Disclosure label="Funding details" compact>
        <div className="rb-row">
          <Users size={20} />
          {c.donors} supporters
        </div>
        <p>Organized by {c.organizer}</p>
      </Disclosure>
      {c.status === "Approved" && (
        <Button
          tone="blue"
          onClick={() => {
            if (m.auth()) {
              m.startDonation(c.id);
              m.go("/campaigns/" + c.id + "/donate");
            }
          }}
        >
          <Heart size={18} /> Donate now
        </Button>
      )}
      <Button
        tone="outline"
        onClick={() => {
          m.setSelectedCampaign(c.id);
          m.setModal("share");
        }}
      >
        <Share2 size={18} /> Share
      </Button>
      <Action href={"/campaigns/" + c.id + "/progress"} tone="link">
        View full progress <ArrowRight size={18} />
      </Action>
      <small className="rb-muted">Sample campaign. No real payments or organizer verification.</small>
    </Card>
  );
}
export function CampaignDetail() {
  const m = useModel(),
    c = m.current;
  const local = m.publicDonations;
  const tab = m.tab === "Donors" ? "Donors" : m.tab.startsWith("Updates") ? "Updates" : "Story";
  return (
    <div className="rb-campaign-page">
      <section className="rb-campaign-hero">
        <div className="rb-wide">
          <Back href="/campaigns">All campaigns</Back>
          <div className="rb-campaign-lead">
            <div>
              <span className="rb-kicker">{c.category}</span>
              <h1>{c.title}</h1>
              <div className="rb-row">
                <span>{c.organizer}</span>
                <Badge>{c.status}</Badge>
                {c.status === "Approved" && <ShieldCheck size={20} color="var(--jade-dark)" />}
              </div>
            </div>
            <Image
              src={c.image || artwork(c)}
              unoptimized={!!c.image}
              alt={c.title}
              width={1000}
              height={620}
              className="rb-cover"
              priority
            />
          </div>
        </div>
      </section>
      <section className="rb-wide rb-campaign-content">
        <article className="rb-campaign-reading">
          <div className="rb-text-tabs">
            {["Story", "Updates", "Donors"].map((t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => m.setTab(t)}>
                {t}
              </button>
            ))}
          </div>
          <div key={tab} className="rb-stack rb-tab-content">
            {tab === "Story" ? (
              <>
                <h2>Our story</h2>
                <p className="rb-story">
                  {c.story.length > 180 ? c.story.slice(0, 180).trimEnd() + "\u2026" : c.story}
                </p>
                {c.story.length > 180 && (
                  <Disclosure label="Read the full story">
                    <p className="rb-story">{c.story}</p>
                  </Disclosure>
                )}
              </>
            ) : tab === "Updates" ? (
              <>
                <h2>Updates</h2>
                <p>No organizer updates yet.</p>
                <Action href={"/campaigns/" + c.id + "/progress"} tone="link">
                  See funding progress <ArrowRight size={18} />
                </Action>
              </>
            ) : (
              <>
                <h2>{c.donors} supporters</h2>
                {m.donorsFailed ? (
                  <DonorsFailed />
                ) : local.length ? (
                  <Table
                    head={["Supporter", "Date", "Amount", "Message"]}
                    rows={local.map((d) => [
                      d.donorName || "Anonymous",
                      formatDateTime(d.date),
                      money(d.amount),
                      d.message || "—",
                    ])}
                  />
                ) : (
                  <Empty title="No contributions yet" />
                )}
              </>
            )}
          </div>
        </article>
        <FundingCard />
      </section>
    </div>
  );
}
export function CampaignProgress() {
  const m = useModel();
  const c = m.current;
  const rows = m.publicDonations;
  const recent = rows.slice(0, 7).reverse();
  const max = Math.max(1, ...recent.map((d) => d.amount));
  return (
    <div className="rb-container rb-section rb-stack rb-impact-report">
      <Back href={"/campaigns/" + c.id}>Back to campaign</Back>
      <div className="rb-report-banner">
        <div>
          <div className="rb-kicker">The impact so far</div>
          <h1>{hasProgress(c) ? pct(c) + "% funded" : "Progress unavailable"}</h1>
          <p>{c.title}</p>
        </div>
        {hasProgress(c) && (
          <div
            className="rb-report-ring"
            style={{
              background:
                "conic-gradient(var(--jade-dark) " + Math.max(0, Math.min(100, pct(c))) + "%,var(--jade-light) 0)",
            }}
          >
            <span>{pct(c)}%</span>
          </div>
        )}
      </div>
      <Stats
        items={[
          { label: "Raised", value: money(c.raised) },
          { label: "Supporters", value: String(c.donors) },
          { label: "Days remaining", value: String(c.days) },
        ]}
      />
      <Card tint="var(--jade-light)" className="rb-stack">
        <h3>Funding goal</h3>
        <div className="rb-between">
          <strong>{money(c.raised)}</strong>
          {hasProgress(c) && <strong>{pct(c)}%</strong>}
        </div>
        <Progress campaign={c} />
        <p>Goal: {money(c.goal)}</p>
        {c.status === "Approved" && (
          <div className="rb-row">
            <Button
              tone="blue"
              onClick={() => {
                if (m.auth()) {
                  m.startDonation(c.id);
                  m.go("/campaigns/" + c.id + "/donate");
                }
              }}
            >
              Donate now
            </Button>
          </div>
        )}
      </Card>
      <Card className="rb-stack">
        <h3>Recent demo contributions</h3>
        {m.donorsFailed ? (
          <DonorsFailed />
        ) : recent.length ? (
          recent.map((d, i) => (
            <div key={d.id} className="rb-stack" style={{ gap: 6 }}>
              <div className="rb-between">
                <span>Contribution {i + 1}</span>
                <strong>{money(d.amount)}</strong>
              </div>
              <div className="rb-progress">
                <span style={{ width: (100 * d.amount) / max + "%" }} />
              </div>
            </div>
          ))
        ) : (
          <Empty title="No contributions yet" />
        )}
      </Card>
      <Card className="rb-stack">
        <Disclosure label="Contribution history">
          {m.donorsFailed ? (
            <DonorsFailed />
          ) : rows.length ? (
            <Table
              head={["Supporter", "Date", "Amount", "Message"]}
              rows={rows.map((d) => [
                d.donorName || "Anonymous",
                formatDateTime(d.date),
                money(d.amount),
                d.message || "—",
              ])}
            />
          ) : (
            <p>No contribution history recorded here.</p>
          )}
        </Disclosure>
      </Card>
      <Card tint="var(--violet-light)" className="rb-stack">
        <ReceiptText size={30} />
        <Disclosure label="Updates and expenses">
          No organizer updates or expense documents are available in this demo.
        </Disclosure>
      </Card>
      <p className="rb-muted rb-small">Totals and contributions are read from the shared database.</p>
    </div>
  );
}
// The step of the form that holds each field, by the field names of the API.
const FIELD_STEPS: Record<string, number> = { title: 0, summary: 0, story: 1, cover: 1, goalAmount: 2, deadline: 2 };
export function CampaignCreate() {
  const m = useModel();
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState("");
  const stages = ["Basics", "Your story", "Goal & review"];
  // Next.js keeps a page that was left (cacheComponents); only the effect cleanup runs. The form opens at step 1 the next time.
  useEffect(
    () => () => {
      setStep(0);
      setErrors({});
      setSubmitted("");
    },
    [],
  );
  // An error disappears when its field changes; the form is checked again on Save draft and Send for review (PA3 Table 6.2.3).
  const change = (key: string, apply: (value: string) => void) => (value: string) => {
    setErrors((e) => {
      const rest = { ...e };
      delete rest[key];
      return rest;
    });
    apply(value);
  };
  const save = async (state: "Draft" | "Pending") => {
    const result = await m.saveCampaign(state);
    if (result.submitted) setSubmitted(result.submitted);
    if (result.errors) {
      setErrors(result.errors);
      setStep(Math.min(...Object.keys(result.errors).map((key) => FIELD_STEPS[key] ?? step)));
    }
  };
  const sent = m.campaigns.find((c) => c.id === submitted);
  if (sent) return <CampaignSubmitted campaign={sent} />;
  return (
    <div className="rb-editor">
      <aside className="rb-editor-aside">
        <div className="rb-kicker">Start something good</div>
        <h1>{m.editingCampaign ? "Edit your fundraiser" : "Bring your cause to life."}</h1>
        <div className="rb-editor-stages">
          {stages.map((label, i) => (
            <button
              key={label}
              type="button"
              aria-current={step === i ? "step" : undefined}
              disabled={i > step}
              onClick={() => setStep(i)}
            >
              <span>{i < step ? <Check size={18} /> : i + 1}</span>
              {label}
            </button>
          ))}
        </div>
        <Disclosure label="Submission checklist">
          <p>Title, summary, story, goal, end date and cover image are required to submit.</p>
        </Disclosure>
        <small>Demo only. All funds are simulated.</small>
      </aside>
      <section className="rb-editor-main">
        <Back href="/my-campaigns">My campaigns</Back>
        <span className="rb-small rb-muted">Step {step + 1} of 3</span>
        <h2>{stages[step]}</h2>
        <div className="rb-editor-fields" key={step}>
          {step === 0 ? (
            <>
              <Field
                label="Campaign title *"
                value={m.campaignTitle}
                onChange={change("title", m.setCampaignTitle)}
                error={errors.title}
              />
              <Field
                label="Short summary *"
                value={m.campaignSummary}
                onChange={change("summary", m.setCampaignSummary)}
                error={errors.summary}
              />
              <Select
                label="Category *"
                value={m.campaignCategory}
                onChange={m.setCampaignCategory}
                options={categories.slice(1)}
              />
            </>
          ) : step === 1 ? (
            <>
              <TextArea
                label="Your story *"
                value={m.campaignStory}
                onChange={change("story", m.setCampaignStory)}
                rows={8}
                error={errors.story}
              />
              <Upload
                label="Cover image *"
                hint="PNG or JPG, up to 2 MB"
                src={m.campaignImage}
                onChange={(file) =>
                  m.loadImage(file, change("cover", m.setCampaignImage), true, (message) =>
                    setErrors((e) => ({ ...e, cover: message })),
                  )
                }
                error={errors.cover}
              />
            </>
          ) : (
            <>
              <Field
                label="Fundraising goal (VND) *"
                type="number"
                value={m.campaignGoal}
                onChange={change("goalAmount", m.setCampaignGoal)}
                error={errors.goalAmount}
                blurOnWheel
              />
              <Field
                label="End date *"
                type="date"
                value={m.campaignEnd}
                onChange={change("deadline", m.setCampaignEnd)}
                error={errors.deadline}
              />
              <Card tint="var(--jade-light)" className="rb-stack">
                <h3>{m.campaignTitle || "Your fundraiser"}</h3>
                <p>{m.campaignSummary}</p>
                <Disclosure label="Preview story">{m.campaignStory}</Disclosure>
                <strong>{money(Number(m.campaignGoal) || 0)}</strong>
              </Card>
            </>
          )}
        </div>
        <div className="rb-between">
          <div className="rb-row">
            {step > 0 && (
              <Button tone="outline" onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            )}
            <Button tone="link" disabled={m.pending} onClick={() => void save("Draft")}>
              Save draft
            </Button>
          </div>
          {step < 2 ? (
            <Button tone="blue" onClick={() => setStep((s) => s + 1)}>
              Continue <ArrowRight size={18} />
            </Button>
          ) : (
            <Button tone="blue" disabled={m.pending} onClick={() => void save("Pending")}>
              Send for review
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
// SCR-02_UC-10_Submit_Campaign_for_Approval: shown after the campaign is saved as Pending Approval (UC-10 step 10, PA3 Table 6.2.3 #8).
function CampaignSubmitted({ campaign: c }: { campaign: Campaign }) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <div className="rb-container rb-section">
      <Heading
        kicker="Submit for approval"
        title="Campaign submitted for approval"
        description="An administrator reviews your campaign against the platform guidelines before it can appear publicly."
      />
      <div className="rb-split">
        <Card className="rb-stack">
          <div className="rb-between">
            <h3>Campaign summary</h3>
            <Badge>{c.status}</Badge>
          </div>
          <Image
            src={c.image || artwork(c)}
            unoptimized={!!c.image}
            width={640}
            height={400}
            className="rb-cover"
            alt="Cover image preview"
          />
          <dl className="rb-summary-list">
            <dt>Campaign title</dt>
            <dd>{c.title}</dd>
            <dt>Short summary</dt>
            <dd>{c.summary}</dd>
            <dt>Fundraising goal</dt>
            <dd>{money(c.goal)}</dd>
            <dt>End date</dt>
            <dd>{formatDate(c.endDate)}</dd>
            <dt>Story</dt>
            <dd className="rb-story">{c.story}</dd>
          </dl>
        </Card>
        <Card tint="var(--butter-light)" className="rb-stack rb-sticky">
          <h3>After submission</h3>
          <p>
            The status is now <strong>Pending Approval</strong>. You will see the decision in My campaigns.
          </p>
          <Action href="/my-campaigns" tone="blue">
            Go to My campaigns
          </Action>
        </Card>
      </div>
    </div>
  );
}
// Messages of PA3 Table 6.2.5, controls 2 and 3.
const vnd = (n: number) => new Intl.NumberFormat("vi-VN").format(n) + " đ";
const MAX_MESSAGE = 200;
export function DonationCheckout() {
  const m = useModel();
  const c = m.current;
  // PA2 UC-16 and BR-12: the demo wallet is the standard way to donate. VNPay (F09) has no wallet step.
  const wallet = m.paymentMethod === "wallet";
  const covered = !wallet || m.amount <= m.balance;
  const step = m.donationStep === 2 && !covered ? 1 : m.donationStep;
  const shownStep = wallet ? step : Math.min(step, 1);
  const amountError =
    !wallet && m.amount > 9999999999
      ? "Enter up to 9,999,999,999 VND."
      : Number.isSafeInteger(m.amount) && m.amount >= 10000
        ? ""
        : "Enter at least 10.000 đ.";
  const left = MAX_MESSAGE - [...m.donationMessage].length;
  const messageError = left < 0 ? "Shorten the message to 200 characters." : "";
  const valid = !amountError && !messageError && covered;
  return (
    <div className="rb-checkout">
      <div className="rb-checkout-top">
        <Back href={"/campaigns/" + c.id}>Back to campaign</Back>
        <h1>
          {["Make a contribution", "Your demo wallet", "Review your contribution", "Thank you for giving!"][step] ||
            "Give with purpose"}
        </h1>
        <small>Demo donation. No real money is charged.</small>
      </div>
      <div className="rb-stepper">
        {(wallet ? ["Amount", "Wallet", "Confirm"] : ["Amount", "Review"]).map((t, i) => (
          <div
            className={"rb-step" + (shownStep >= i ? " active" : "")}
            key={t}
            aria-current={shownStep === i ? "step" : undefined}
          >
            <span>{shownStep > i ? <Check size={16} /> : i + 1}</span>
            {t}
          </div>
        ))}
      </div>
      <div className="rb-split">
        <Card className="rb-stack">
          {step === 0 ? (
            <>
              {SHOW_DEMO_WALLET ? (
                <>
                  <div className="rb-balance-line">
                    <Wallet size={21} aria-hidden="true" />
                    <span>Wallet balance</span>
                    <strong>{money(m.balance)}</strong>
                  </div>
                  <h3>Choose how to pay</h3>
                  <div className="rb-row">
                    <Choice selected={wallet} onClick={() => m.setPaymentMethod("wallet")}>
                      Demo wallet
                    </Choice>
                    {SHOW_VNPAY_DONATION && (
                      <Choice selected={!wallet} onClick={() => m.setPaymentMethod("sandbox")}>
                        VNPay simulator
                      </Choice>
                    )}
                  </div>
                  {!wallet && <p>Pay directly through VNPay. Your wallet balance stays unchanged.</p>}
                </>
              ) : (
                <p>Pay directly using the VNPay simulator. No real money is charged.</p>
              )}
              <h3>Choose an amount</h3>
              <div className="rb-choice-grid">
                {[50000, 100000, 200000, 500000, 1000000, 2000000].map((a) => (
                  <Choice selected={m.amount === a} key={a} onClick={() => m.setAmount(a)}>
                    {money(a)}
                  </Choice>
                ))}
              </div>
              <Field
                label="Other amount (VND)"
                type="number"
                value={m.amount ? String(m.amount) : ""}
                onChange={(v) => m.setAmount(Number(v))}
                hint="Minimum 10,000 VND"
                error={amountError}
                blurOnWheel
              />
              <Disclosure label="Add a message (optional)" compact>
                <TextArea
                  label="Message of encouragement"
                  value={m.donationMessage}
                  onChange={m.setDonationMessage}
                  error={messageError}
                />
                <small className="rb-muted">
                  {Math.max(0, left)} characters left. The message is shown in the public donor list.
                </small>
              </Disclosure>
              <label className="rb-check">
                <input type="checkbox" checked={m.anonymous} onChange={(e) => m.setAnonymous(e.target.checked)} /> Give
                anonymously
              </label>
              <Button
                tone="blue"
                disabled={!!amountError || !!messageError}
                onClick={() => m.setDonationStep(wallet ? 1 : 2)}
              >
                Continue
              </Button>
            </>
          ) : step === 1 ? (
            <>
              <Card tint="var(--jade-light)" className="rb-stack">
                <Wallet size={28} />
                <p>Available demo balance</p>
                <strong className="rb-money">{money(m.balance)}</strong>
              </Card>
              <div className="rb-between">
                <span>Your contribution</span>
                <strong>{money(m.amount)}</strong>
              </div>
              {valid && (
                <div className="rb-between">
                  <span>Remaining balance</span>
                  <strong>{money(m.balance - m.amount)}</strong>
                </div>
              )}
              {!covered && (
                <p role="alert">
                  Insufficient demo wallet balance. Your balance ({vnd(m.balance)}) is lower than the donation amount (
                  {vnd(m.amount)}). Go back and enter a smaller amount.
                </p>
              )}
              <div className="rb-row">
                <Button tone="outline" onClick={() => m.setDonationStep(0)}>
                  Back
                </Button>
                <Button tone="blue" disabled={!valid} onClick={() => m.setDonationStep(2)}>
                  Continue
                </Button>
              </div>
            </>
          ) : step === 2 ? (
            <>
              <h3>One last look</h3>
              {[
                ["Campaign", c.title],
                ["Contribution", money(m.amount)],
                ["Payment method", wallet ? "Demo wallet" : "VNPay simulator"],
                ["Public name", m.anonymous ? "Anonymous" : m.account.name],
                ["Message", m.donationMessage.trim() || "None"],
              ].map(([k, v]) => (
                <div className="rb-between" key={k}>
                  <span>{k}</span>
                  <strong>{v}</strong>
                </div>
              ))}
              <p>By confirming, you accept that a completed donation cannot be cancelled.</p>
              <div className="rb-row">
                <Button tone="outline" onClick={() => m.setDonationStep(wallet ? 1 : 0)}>
                  Back
                </Button>
                <Button
                  tone="blue"
                  disabled={!valid || c.status !== "Approved" || m.pending}
                  onClick={() => m.auth() && m.donate()}
                >
                  {wallet ? "Confirm donation" : m.pending ? "Opening VNPay..." : "Pay with VNPay"}
                </Button>
              </div>
            </>
          ) : (
            <>
              <ShieldCheck size={52} color="var(--jade-dark)" />
              <h3>You&apos;ve made a difference.</h3>
              <p>
                Your simulated contribution of <strong>{money(m.amount)}</strong> has been recorded.
              </p>
              <Action href="/donations" tone="blue">
                View donation history
              </Action>
              <Action href={"/campaigns/" + c.id} tone="outline">
                Back to campaign
              </Action>
            </>
          )}
        </Card>
        <Card className="rb-stack rb-sticky rb-checkout-summary">
          <Image
            src={c.image || artwork(c)}
            unoptimized={!!c.image}
            width={500}
            height={300}
            alt={c.title}
            className="rb-cover"
          />
          <h3>{c.title}</h3>
          <p>{money(c.raised)} raised</p>
          <Progress campaign={c} />
          <div className="rb-between">
            <small>Contribution</small>
            <strong>{money(m.amount)}</strong>
          </div>
        </Card>
      </div>
    </div>
  );
}
