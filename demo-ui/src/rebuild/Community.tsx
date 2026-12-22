"use client";
import { BrowseHeader, BrowseSearch, BrowseSort } from "./BrowseHeader";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Heart, Share2, Flag, MessageCircle, Plus, Send } from "lucide-react";
import { formatDateTime } from "@/lib/presentation";
import { useModel } from "./context";
import { Action, Button, Back, Avatar, Card, Empty, Field, TextArea, Upload, PostCard, Disclosure } from "./primitives";

// UC-06: searching needs a login and a keyword (PA4 TC-F02-02). The keyword is applied on submit, not while typing.
function StorySearch() {
  const m = useModel();
  const [keyword, setKeyword] = useState(m.search);
  return (
    <form
      className="rb-wide browse-filter story-filter"
      onSubmit={(e) => {
        e.preventDefault();
        if (!m.auth()) return;
        const value = keyword.trim();
        if (!value) return m.flash("Enter a keyword to search.");
        void m.searchPosts(value);
      }}
    >
      <BrowseSearch
        label="Search stories"
        placeholder="Find a topic or a person"
        submit
        value={keyword}
        onChange={setKeyword}
      />
      <BrowseSort forum />
    </form>
  );
}
export function CommunityList() {
  const m = useModel();
  const isSearch = m.path.endsWith("/search");
  const guest = !m.account.loggedIn;
  const keyword = isSearch ? m.search.trim() : "";
  const blocked = isSearch && (guest || !keyword);
  const posts = [...m.visiblePosts];
  if (m.sort === "Most reactions") posts.sort((a, b) => b.reactions - a.reactions);
  if (m.sort === "Most comments") posts.sort((a, b) => b.comments.length - a.comments.length);
  return (
    <>
      <BrowseHeader forum search={isSearch}>
        {!isSearch && (
          <Button tone="blue" onClick={() => m.auth() && m.go("/community/create")}>
            <Plus size={18} /> Share a story
          </Button>
        )}
      </BrowseHeader>
      <StorySearch key={m.path + m.search} />
      <div className="rb-container rb-section rb-stack rb-community-board">
        {guest && (
          <Card tint="var(--butter-light)" className="rb-stack">
            <h3>There&apos;s room for everyone.</h3>
            <p>{isSearch ? "Log in to search stories." : "Browse stories as a guest, or sign in to take part."}</p>
            <Button tone="blue" onClick={() => m.setModal("login")}>
              Join the conversation
            </Button>
          </Card>
        )}
        {blocked ? (
          !guest && <p role="status">Enter a keyword to search.</p>
        ) : (
          <>
            <div className="rb-between">
              <h2>
                {isSearch
                  ? "Search results"
                  : m.sort === "Most reactions" || m.sort === "Most comments"
                    ? "Community stories"
                    : "Latest stories"}
              </h2>
              <span className="rb-small">{m.visiblePosts.length} stories</span>
            </div>
            {m.visiblePosts.length ? (
              <div className="rb-feed">
                {posts.map((p) => (
                  <PostCard key={p.id} post={p} />
                ))}
              </div>
            ) : (
              <Empty title="No stories found">
                {isSearch && (
                  <Action tone="outline" href="/community">
                    Clear search
                  </Action>
                )}
              </Empty>
            )}
          </>
        )}
      </div>
    </>
  );
}
export function CommunityCreate() {
  const m = useModel();
  return (
    <div className="rb-composer">
      <aside className="rb-composer-aside">
        <div className="rb-kicker">Your voice matters</div>
        <h1>Share a story.</h1>
        <Image src="/photos/community.webp" width={500} height={340} alt="Community volunteers" />
        <Disclosure label="Community guidelines">
          Share practical experiences, ideas and encouragement. Posts are public at once and subject to moderation.
        </Disclosure>
      </aside>
      <section className="rb-composer-main">
        <Back href="/community">Back to the community</Back>
        <h2>New post</h2>
        <div className="rb-stack">
          <Field label="Post title (optional)" value={m.postTitle} onChange={m.setPostTitle} />
          <TextArea label="Post content (required)" value={m.postBody} onChange={m.setPostBody} rows={10} />
          <small className="rb-muted">{m.postBody.length}/5000 characters</small>
          <Upload
            label="Image (optional)"
            src={m.postImage}
            onChange={(file) =>
              file && !["image/png", "image/jpeg"].includes(file.type)
                ? m.flash("Choose a PNG or JPEG image.")
                : m.loadImage(file, m.setPostImage)
            }
          />
          <div className="rb-row">
            <Button tone="blue" disabled={m.pending} onClick={m.publish}>
              Publish post
            </Button>
            <Action tone="outline" href="/community">
              Cancel
            </Action>
          </div>
        </div>
      </section>
    </div>
  );
}
export function CommunityDetail() {
  const m = useModel();
  const p = m.post;
  if (!p)
    return (
      <Empty title="This story is no longer available">
        <Action href="/community">Back to stories</Action>
      </Empty>
    );
  const own = p.mine;
  const liked = m.likes.includes(p.id);
  return (
    <div className="rb-article-page">
      <div className="rb-article-nav">
        <Back href="/community">Back to stories</Back>
        <Link href="/community/create">Write a story</Link>
      </div>
      <article className="rb-stack rb-article">
        <div className="rb-row">
          <Avatar name={p.author} />
          <div>
            <strong>{p.author}</strong>
            <p className="rb-small rb-muted">{formatDateTime(p.date)}</p>
          </div>
        </div>
        <h1>{p.title}</h1>
        {p.status !== "Approved" && (
          <p role="status">
            {p.status}
            {p.reviewReason ? " - " + p.reviewReason : ""}
          </p>
        )}
        {p.image && (
          <Image
            src={p.image}
            unoptimized
            width={1000}
            height={620}
            alt="Photo attached to this story"
            className="rb-cover"
          />
        )}
        <p className="rb-story">{p.body.length > 220 ? p.body.slice(0, 220).trimEnd() + "…" : p.body}</p>
        {p.body.length > 220 && (
          <Disclosure label="Continue reading">
            <p className="rb-story">{p.body}</p>
          </Disclosure>
        )}
        <div className="rb-between">
          <span className="rb-muted">
            {p.reactions} reactions · {p.comments.length} comments
          </span>
          <div className="rb-row">
            <Button
              tone={liked ? "blue" : "outline"}
              disabled={p.status !== "Approved" || m.pending}
              onClick={() => m.addReaction(p.id, "SUPPORT")}
            >
              <Heart size={18} fill={liked ? "currentColor" : "none"} />
              {p.myReaction === "SUPPORT" ? "Supported" : "Show support"}
            </Button>
            <Button
              tone={p.myReaction === "LIKE" ? "blue" : "outline"}
              disabled={p.status !== "Approved" || m.pending}
              onClick={() => m.addReaction(p.id, "LIKE")}
            >
              Like
            </Button>
            <Button
              tone={p.myReaction === "LOVE" ? "blue" : "outline"}
              disabled={p.status !== "Approved" || m.pending}
              onClick={() => m.addReaction(p.id, "LOVE")}
            >
              Love
            </Button>
            <Button
              tone="link"
              onClick={() => {
                if (!m.auth()) return;
                m.setSelectedPost(p.id);
                m.setModal("share");
              }}
            >
              <Share2 size={18} /> Share
            </Button>
            {m.account.loggedIn && !own && p.status === "Approved" && (
              <Button
                tone="link"
                onClick={() => {
                  if (p.reported) return m.flash("You have already reported this post.");
                  m.setSelectedPost(p.id);
                  m.setReportReason("");
                  m.setModal("report");
                }}
              >
                <Flag size={18} /> Report
              </Button>
            )}
          </div>
        </div>
        {own && (
          <div className="rb-row">
            {!p.hidden && (
              <Button
                tone="outline"
                onClick={() => {
                  m.setSelectedPost(p.id);
                  m.setPostBody(p.body);
                  m.setModal("edit-post");
                }}
              >
                Edit story
              </Button>
            )}
            <Button
              tone="danger"
              onClick={() => {
                m.setSelectedPost(p.id);
                m.setModal("delete-post");
              }}
            >
              Delete story
            </Button>
          </div>
        )}
      </article>
      <hr className="rb-divider" />
      <Card className="rb-stack rb-comments">
        <h3>Join the conversation ({p.comments.length})</h3>
        {p.comments.length ? (
          p.comments.map((c, i) => (
            <div className="rb-row" key={i} style={{ alignItems: "flex-start" }}>
              <Avatar name={c.author} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{c.author}</strong>
                <p>{c.body}</p>
              </div>
            </div>
          ))
        ) : (
          <div className="rb-row">
            <MessageCircle size={22} /> Be the first to leave a kind word.
          </div>
        )}
        <TextArea
          label={m.account.loggedIn ? "Comment as " + m.account.name : "Leave a comment"}
          value={m.comment}
          onChange={m.setComment}
        />
        <div className="rb-row">
          <Button tone="blue" disabled={p.status !== "Approved" || m.pending} onClick={() => m.addComment(p.id)}>
            <Send size={18} /> Post comment
          </Button>
        </div>
      </Card>
    </div>
  );
}
