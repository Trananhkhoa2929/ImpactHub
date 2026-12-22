"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  ChevronRight,
  Flag,
  HandHeart,
  Heart,
  ImagePlus,
  MessageCircle,
  Pencil,
  Search,
  Send,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import { money } from "@/lib/data";
import { artwork, formatDateTime, hasProgress, pct, timeAgo } from "@/lib/presentation";
import { useModel } from "./context";
import { Action, Avatar, Back, Button, Empty, Progress } from "./primitives";
import type { Post } from "./types";

const EXCERPT = 220;
const isPublic = (campaign: { status: string }) => ["Approved", "Closed"].includes(campaign.status);
// The server lists a post without its own title under the start of its text; that copy is not shown as a title.
const hasTitle = (post: Post) => !post.body.startsWith(post.title);

/** The campaign attached to a post: name and funding progress, opens the campaign page. Hidden while the campaign is not public. */
function CampaignBar({ id }: { id?: string }) {
  const m = useModel(),
    c = m.campaigns.find((item) => item.id === id && isPublic(item));
  if (!c) return null;
  return (
    <Link href={"/campaigns/" + c.id} className="fm-fund">
      <Image unoptimized={!!c.image} src={c.image || artwork(c)} width={96} height={96} alt="" />
      <div className="fm-fund-body">
        <div className="fm-fund-top">
          <strong>{c.title}</strong>
          {hasProgress(c) && <span>{pct(c)}%</span>}
        </div>
        <Progress campaign={c} />
        <small>
          {money(c.raised)} raised of {money(c.goal)}
          {c.status === "Closed" && " · Closed"}
        </small>
      </div>
      <ChevronRight size={18} />
    </Link>
  );
}

function IconButton({
  label,
  count,
  pressed,
  disabled,
  onClick,
  children,
}: {
  label: string;
  count?: number;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="fm-icon"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      {!!count && <span>{count}</span>}
    </button>
  );
}

function PostCard({ post: p }: { post: Post }) {
  const m = useModel(),
    [open, setOpen] = useState(false);
  const long = p.body.length > EXCERPT,
    text = long && !open ? p.body.slice(0, EXCERPT).replace(/\s+\S*$/, "") + "…" : p.body,
    href = "/community/" + p.id;
  return (
    <article className="fm-post">
      <Avatar name={p.author} />
      <div className="fm-post-main">
        <div className="fm-meta">
          <strong>{p.author}</strong>
          <time dateTime={p.date} title={formatDateTime(p.date)}>
            {timeAgo(p.date)}
          </time>
          {p.status !== "Approved" && <span className="rb-badge">{p.status}</span>}
        </div>
        {hasTitle(p) ? (
          <>
            <Link className="rb-card-title" href={href}>
              {p.title}
            </Link>
            <p className="rb-story">{text}</p>
          </>
        ) : (
          <Link className="rb-card-title fm-text" href={href}>
            {text}
          </Link>
        )}
        {long && !open && (
          <button type="button" className="fm-more" onClick={() => setOpen(true)}>
            Continue reading
          </button>
        )}
        {p.image && (
          <Image
            unoptimized
            src={p.image}
            width={600}
            height={400}
            className="fm-photo"
            alt="Photo attached to this story"
          />
        )}
        <CampaignBar id={p.campaignId} />
        <div className="fm-actions">
          <IconButton
            label={p.myReaction ? "Remove your reaction" : "React with love"}
            count={p.reactions}
            pressed={!!p.myReaction}
            disabled={p.status !== "Approved" || m.pending}
            onClick={() => m.addReaction(p.id, p.myReaction || "LOVE")}
          >
            <Heart size={20} />
          </IconButton>
          <Link className="fm-icon" href={href} aria-label={"Comments: " + p.comments.length} title="Comments">
            <MessageCircle size={20} />
            {!!p.comments.length && <span>{p.comments.length}</span>}
          </Link>
          <IconButton
            label="Share"
            onClick={() => {
              if (!m.auth()) return;
              m.setSelectedPost(p.id);
              m.setModal("share");
            }}
          >
            <Send size={20} />
          </IconButton>
        </div>
      </div>
    </article>
  );
}

// UC-06: searching needs a login and a keyword (PA4 TC-F02-02). The keyword is applied on submit, not while typing.
function StorySearch() {
  const m = useModel(),
    [keyword, setKeyword] = useState(m.search);
  return (
    <form
      className="fm-search"
      onSubmit={(e) => {
        e.preventDefault();
        if (!m.auth()) return;
        const value = keyword.trim();
        if (!value) return m.flash("Enter a keyword to search.");
        void m.searchPosts(value);
      }}
    >
      <input
        aria-label="Search stories"
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder="Search"
      />
      <button type="submit" aria-label="Search">
        <Search size={18} />
      </button>
    </form>
  );
}

const ORDERS: Record<string, (a: Post, b: Post) => number> = {
  Latest: () => 0,
  "Most reactions": (a, b) => b.reactions - a.reactions,
  "Most comments": (a, b) => b.comments.length - a.comments.length,
};

export function CommunityList() {
  const m = useModel(),
    isSearch = m.path.endsWith("/search"),
    guest = !m.account.loggedIn;
  const blocked = isSearch && (guest || !m.search.trim());
  // The sort parameter is shared with the campaign list, whose options do not apply here.
  const order = m.sort in ORDERS ? m.sort : "Latest",
    posts = [...m.visiblePosts].sort(ORDERS[order]);
  return (
    <div className="fm-page">
      <header className="fm-head">
        <h1>{isSearch ? "Search results" : order === "Latest" ? "Latest stories" : "Community stories"}</h1>
        {!blocked && (
          <select className="fm-sort" aria-label="Sort by" value={order} onChange={(e) => m.setSort(e.target.value)}>
            {Object.keys(ORDERS).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        )}
        <StorySearch key={m.path + m.search} />
      </header>
      <div className="fm-card">
        {!isSearch && (
          <button
            type="button"
            className="fm-start"
            aria-label="Share a story"
            onClick={() => m.auth() && m.go("/community/create")}
          >
            <Avatar name={m.account.name} />
            <span>What&apos;s your story?</span>
            <span className="fm-pill">Post</span>
          </button>
        )}
        {blocked ? (
          <div className="fm-note" role="status">
            {guest ? (
              <>
                <p>Log in to search stories.</p>
                <Button tone="blue" onClick={() => m.setModal("login")}>
                  Log in
                </Button>
              </>
            ) : (
              <p>Enter a keyword to search.</p>
            )}
          </div>
        ) : posts.length ? (
          posts.map((p) => <PostCard key={p.id} post={p} />)
        ) : (
          <Empty title="No stories found">
            {isSearch && (
              <Action tone="outline" href="/community">
                Clear search
              </Action>
            )}
          </Empty>
        )}
      </div>
    </div>
  );
}

export function CommunityCreate() {
  const m = useModel(),
    campaigns = m.linkableCampaigns;
  const choosePhoto = (file: File | null) =>
    file && !["image/png", "image/jpeg"].includes(file.type)
      ? m.flash("Choose a PNG or JPEG image.")
      : m.loadImage(file, m.setPostImage);
  return (
    <div className="fm-page">
      <header className="fm-head">
        <Back href="/community">Back to stories</Back>
        <h1>New post</h1>
      </header>
      <div className="fm-card">
        <div className="fm-post">
          <Avatar name={m.account.name} />
          <div className="fm-post-main fm-compose">
            <strong>{m.account.name}</strong>
            <input
              aria-label="Post title (optional)"
              placeholder="Title (optional)"
              value={m.postTitle}
              onChange={(e) => m.setPostTitle(e.target.value)}
            />
            <textarea
              aria-label="Post content (required)"
              placeholder="What's your story?"
              rows={4}
              value={m.postBody}
              onChange={(e) => m.setPostBody(e.target.value)}
            />
            {m.postImage && (
              <div className="fm-attached">
                <Image
                  unoptimized
                  src={m.postImage}
                  width={600}
                  height={400}
                  className="fm-photo"
                  alt="Attached image preview"
                />
                <button
                  type="button"
                  className="fm-remove"
                  aria-label="Remove photo"
                  onClick={() => m.setPostImage("")}
                >
                  <X size={16} />
                </button>
              </div>
            )}
            <CampaignBar id={m.postCampaign} />
            <div className="fm-tools">
              <label className="fm-tool">
                <ImagePlus size={18} />
                {m.postImage ? "Change photo" : "Add photo"}
                <input
                  className="rb-sr"
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    e.target.value = "";
                    choosePhoto(file);
                  }}
                />
              </label>
              {!!campaigns.length && (
                <label className="fm-tool">
                  <HandHeart size={18} />
                  <select
                    aria-label="Campaign (optional)"
                    value={m.postCampaign}
                    onChange={(e) => m.setPostCampaign(e.target.value)}
                  >
                    <option value="">{m.postCampaign ? "Remove campaign" : "Add campaign"}</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>
        </div>
        <footer className="fm-foot">
          <small>{m.postBody.length}/5000 characters · PNG or JPEG, up to 2 MB · Public at once</small>
          <Button tone="blue" disabled={m.pending} onClick={m.publish}>
            Publish post
          </Button>
        </footer>
      </div>
    </div>
  );
}

export function CommunityDetail() {
  const m = useModel(),
    p = m.post;
  if (!p)
    return (
      <Empty title="This story is no longer available">
        <Action href="/community">Back to stories</Action>
      </Empty>
    );
  const closed = p.status !== "Approved" || m.pending;
  const pick = (modal: "share" | "report" | "edit-post" | "delete-post") => {
    m.setSelectedPost(p.id);
    m.setModal(modal);
  };
  return (
    <div className="fm-page">
      <header className="fm-head">
        <Back href="/community">Back to stories</Back>
      </header>
      <div className="fm-card">
        <article className="fm-post fm-detail">
          <div className="fm-author">
            <Avatar name={p.author} />
            <div className="fm-meta">
              <strong>{p.author}</strong>
              <time dateTime={p.date}>{formatDateTime(p.date)}</time>
            </div>
            <div className="fm-manage">
              {p.mine && !p.hidden && (
                <IconButton
                  label="Edit story"
                  onClick={() => {
                    m.setPostBody(p.body);
                    pick("edit-post");
                  }}
                >
                  <Pencil size={18} />
                </IconButton>
              )}
              {p.mine && (
                <IconButton label="Delete story" onClick={() => pick("delete-post")}>
                  <Trash2 size={18} />
                </IconButton>
              )}
              {m.account.loggedIn && !p.mine && p.status === "Approved" && (
                <IconButton
                  label="Report"
                  onClick={() => {
                    if (p.reported) return m.flash("You have already reported this post.");
                    m.setReportReason("");
                    pick("report");
                  }}
                >
                  <Flag size={18} />
                </IconButton>
              )}
            </div>
          </div>
          <div className="fm-post-main">
            {p.status !== "Approved" && (
              <p role="status" className="fm-status">
                {p.status}
                {p.reviewReason ? " - " + p.reviewReason : ""}
              </p>
            )}
            <h1 className={hasTitle(p) ? undefined : "rb-sr"}>{p.title}</h1>
            <p className="rb-story">{p.body}</p>
            {p.image && (
              <Image
                src={p.image}
                unoptimized
                width={1000}
                height={620}
                alt="Photo attached to this story"
                className="fm-photo"
              />
            )}
            <CampaignBar id={p.campaignId} />
            <div className="fm-actions">
              <IconButton
                label="Love"
                pressed={p.myReaction === "LOVE"}
                disabled={closed}
                onClick={() => m.addReaction(p.id, "LOVE")}
              >
                <Heart size={20} />
              </IconButton>
              <IconButton
                label="Like"
                pressed={p.myReaction === "LIKE"}
                disabled={closed}
                onClick={() => m.addReaction(p.id, "LIKE")}
              >
                <ThumbsUp size={20} />
              </IconButton>
              <IconButton
                label="Show support"
                pressed={p.myReaction === "SUPPORT"}
                disabled={closed}
                onClick={() => m.addReaction(p.id, "SUPPORT")}
              >
                <HandHeart size={20} />
              </IconButton>
              <IconButton
                label="Share"
                onClick={() => {
                  if (m.auth()) pick("share");
                }}
              >
                <Send size={20} />
              </IconButton>
              <span className="fm-counts">
                {p.reactions} reactions · {p.comments.length} comments
              </span>
            </div>
          </div>
        </article>
        <section className="fm-comments" aria-labelledby="fm-comments-title">
          <h2 id="fm-comments-title">Join the conversation ({p.comments.length})</h2>
          {p.comments.map((c, i) => (
            <div className="fm-comment" key={i}>
              <Avatar name={c.author} />
              <div>
                <strong>{c.author}</strong>
                <p>{c.body}</p>
              </div>
            </div>
          ))}
          <div className="fm-reply">
            <Avatar name={m.account.name} />
            <textarea
              aria-label={m.account.loggedIn ? "Comment as " + m.account.name : "Leave a comment"}
              placeholder={"Reply to " + p.author}
              rows={1}
              value={m.comment}
              onChange={(e) => m.setComment(e.target.value)}
            />
            <Button tone="blue" disabled={closed} onClick={() => m.addComment(p.id)}>
              Post comment
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
