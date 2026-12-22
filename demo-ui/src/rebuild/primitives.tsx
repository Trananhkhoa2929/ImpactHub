"use client";
import { formatDateTime } from "@/lib/presentation";
import { useId, useRef, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronLeft, ChevronDown, Heart } from "lucide-react";
import { money } from "@/lib/data";
import type { Campaign, Post } from "./types";
import { artwork, avatar, hasProgress, pct } from "@/lib/presentation";
import Image from "next/image";
import { Friend } from "./PlayfulIllustrations";

export function Button({
  children,
  onClick,
  tone = "",
  disabled = false,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  tone?: "" | "blue" | "outline" | "link" | "danger";
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button className={"rb-btn " + tone} type={type} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}
export function Action({
  children,
  href,
  tone = "",
}: {
  children: ReactNode;
  href: string;
  tone?: "" | "blue" | "outline" | "link";
}) {
  return (
    <Link href={href} className={"rb-btn " + tone}>
      {children}
    </Link>
  );
}
// NFR-07: the error follows the label instead of being inside it, so it describes the control and does not change its name.
const FieldError = ({ id, error }: { id: string; error?: string }) =>
  error ? (
    <p id={id} className="rb-field-error">
      {error}
    </p>
  ) : null;
const invalid = (id: string, error?: string) => (error ? { "aria-invalid": true, "aria-describedby": id } : {});
export function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder = "",
  hint,
  error,
  blurOnWheel = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  hint?: string;
  error?: string;
  blurOnWheel?: boolean;
}) {
  const id = useId() + "-error";
  return (
    <>
      <label className="rb-field">
        <span>{label}</span>
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          onWheel={blurOnWheel ? (e) => e.currentTarget.blur() : undefined}
          {...invalid(id, error)}
        />
        {hint && <small className="rb-muted">{hint}</small>}
      </label>
      <FieldError id={id} error={error} />
    </>
  );
}
export function TextArea({
  label,
  value,
  onChange,
  rows = 5,
  placeholder = "",
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  error?: string;
}) {
  const id = useId() + "-error";
  return (
    <>
      <label className="rb-field">
        <span>{label}</span>
        <textarea
          rows={rows}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          {...invalid(id, error)}
        />
      </label>
      <FieldError id={id} error={error} />
    </>
  );
}
export function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <label className="rb-field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
export function Upload({
  label,
  onChange,
  src,
  error,
  hint = "Image, up to 2 MB",
}: {
  label: string;
  onChange: (file: File | null) => void;
  src: string;
  error?: string;
  hint?: string;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="rb-stack">
      <div className="rb-field">
        <label htmlFor={inputId}>{label}</label>
        <input
          id={inputId}
          ref={inputRef}
          type="file"
          accept="image/*"
          hidden
          aria-invalid={error ? true : undefined}
          aria-describedby={inputId + "-hint" + (error ? " " + inputId + "-error" : "")}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onChange(file);
          }}
        />
        <div className="rb-row rb-upload-control">
          <Button tone="outline" onClick={() => inputRef.current?.click()}>
            {src ? "Change image" : "Choose image"}
          </Button>
          <span className="rb-muted rb-small" role="status">
            {src ? "Image selected" : "No image selected"}
          </span>
        </div>
        <small id={inputId + "-hint"} className="rb-muted">
          {hint}
        </small>
        <FieldError id={inputId + "-error"} error={error} />
      </div>
      {src && (
        <Image unoptimized src={src} width={640} height={400} className="rb-cover" alt="Attached image preview" />
      )}
    </div>
  );
}
export function Card({ children, tint, className = "" }: { children: ReactNode; tint?: string; className?: string }) {
  return (
    <section
      className={"rb-card " + (tint ? "tinted " : "") + className}
      style={tint ? ({ "--tint": tint } as CSSProperties) : undefined}
    >
      {children}
    </section>
  );
}
export function Intro({ kicker, title, children }: { kicker?: string; title: string; children?: ReactNode }) {
  return (
    <div className="rb-intro">
      {kicker && <div className="rb-kicker">{kicker}</div>}
      <h2>{title}</h2>
      {children && <p>{children}</p>}
    </div>
  );
}
export function Heading({
  title,
  description,
  kicker,
  center = false,
}: {
  title: string;
  description?: string;
  kicker?: string;
  center?: boolean;
}) {
  return (
    <div className={"rb-heading" + (center ? " rb-center" : "")}>
      {kicker && <div className="rb-kicker">{kicker}</div>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
  );
}
export function Back({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Action tone="link" href={href}>
      <ChevronLeft size={18} />
      {children}
    </Action>
  );
}
export function Badge({ children }: { children: string }) {
  return (
    <span className="rb-badge" data-status={children}>
      {children}
    </span>
  );
}
export function Avatar({ name, big = false }: { name: string; big?: boolean }) {
  return <span className={"rb-avatar" + (big ? " big" : "")}>{avatar(name)}</span>;
}
export function Progress({ campaign }: { campaign: Campaign }) {
  if (!hasProgress(campaign))
    return (
      <p role="status" className="rb-small rb-muted">
        Funding progress cannot be calculated right now.
      </p>
    );
  const value = Math.max(0, Math.min(100, pct(campaign)));
  return (
    <div
      className="rb-progress"
      role="progressbar"
      aria-label="Funding progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
    >
      <span style={{ width: value + "%" }} />
    </div>
  );
}
export function Choice({
  selected,
  children,
  onClick,
}: {
  selected: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button type="button" className="rb-choice" aria-pressed={selected} onClick={onClick}>
      <span>
        {selected ? (
          <Check size={18} />
        ) : (
          <span
            style={{ display: "block", width: 18, height: 18, border: "1px solid var(--neutral)", borderRadius: "50%" }}
          />
        )}
      </span>
      {children}
    </button>
  );
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rb-empty">
      <Friend kind="green" className="pf-empty-friend" />
      <h4>{title}</h4>
      {children}
    </div>
  );
}
export function Disclosure({
  label,
  children,
  compact = false,
  initialOpen = false,
}: {
  label: string;
  children: ReactNode;
  compact?: boolean;
  initialOpen?: boolean;
}) {
  return (
    <details className={"rb-disclosure" + (compact ? " compact" : "")} open={initialOpen || undefined}>
      <summary>
        <span>{label}</span>
        <ChevronDown size={20} />
      </summary>
      <div className="rb-disclosure-body">{children}</div>
    </details>
  );
}
export function Stats({ items }: { items: { label: string; value: string; detail?: string }[] }) {
  return (
    <div className="rb-stat-grid">
      {items.map((x) => (
        <div className="rb-stat" key={x.label}>
          <span>{x.label}</span>
          <strong className="rb-money">{x.value}</strong>
          {x.detail && <small>{x.detail}</small>}
        </div>
      ))}
    </div>
  );
}
export function CampaignCard({ campaign: c }: { campaign: Campaign }) {
  return (
    <article className="rb-discovery-card">
      <Link href={"/campaigns/" + c.id} className="rb-discovery-image">
        <Image unoptimized={!!c.image} src={c.image || artwork(c)} width={640} height={400} alt={c.title} />
        <span className="rb-badge">{c.category}</span>
      </Link>
      <div className="rb-discovery-body">
        <Link className="rb-card-title" href={"/campaigns/" + c.id}>
          {c.title}
        </Link>
        <div className="rb-between">
          <strong>{money(c.raised)}</strong>
          <small>{pct(c)}%</small>
        </div>
        <Progress campaign={c} />
        <Action href={"/campaigns/" + c.id} tone="link">
          View campaign <ArrowRight size={16} />
        </Action>
      </div>
    </article>
  );
}
export function PostCard({ post: p }: { post: Post }) {
  return (
    <article className="rb-feed-item">
      <div className="rb-row">
        <Avatar name={p.author} />
        <div>
          <strong>{p.author}</strong>
          <div className="rb-small rb-muted">{formatDateTime(p.date)}</div>
        </div>
      </div>
      <Link className="rb-card-title" href={"/community/" + p.id}>
        {p.title}
      </Link>
      {p.status !== "Approved" && <span className="rb-badge">{p.status}</span>}
      {p.image && (
        <Image unoptimized src={p.image} width={600} height={400} className="rb-feed-image" alt="Community post" />
      )}
      {p.body !== p.title && (
        <p className="rb-story">{p.body.length > 220 ? p.body.slice(0, 220).trimEnd() + "…" : p.body}</p>
      )}
      {p.body.length > 220 && (
        <Disclosure label="Continue reading">
          <p className="rb-story">{p.body}</p>
        </Disclosure>
      )}
      <div className="rb-between">
        <span className="rb-row rb-muted rb-small">
          <Heart size={16} />
          {p.reactions} · {p.comments.length} comments
        </span>
        <Action href={"/community/" + p.id} tone="link">
          Read story <ArrowRight size={16} />
        </Action>
      </div>
    </article>
  );
}
export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="rb-table-wrap">
      <table className="rb-table">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j} data-label={head[j]}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Loading() {
  return (
    <div className="rb-loading" role="status">
      <div className="rb-spinner" />
      <span>Loading ImpactHub...</span>
    </div>
  );
}
export function GoogleAuthButton({
  onClick,
  disabled = false,
  label = "Continue with Google",
}: {
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button type="button" className="rb-btn outline rb-google-btn" disabled={disabled} onClick={onClick}>
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.64v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.9z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.02c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.27v3.12A12 12 0 0 0 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.26A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.55.38-2.26V6.62H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4.01-3.12z"
        />
        <path
          fill="#EA4335"
          d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l4.01 3.12C6.23 6.88 8.88 4.77 12 4.77z"
        />
      </svg>
      {label}
    </button>
  );
}
