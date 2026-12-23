import { useId, useState } from "react";
import { HandHeart, Heart, ThumbsUp, X } from "lucide-react";
import { useModel } from "./context";
import { Avatar, Button } from "./primitives";
import type { ForumComment, Post } from "./types";

const reactions = [
  { type: "LIKE", label: "Like", Icon: ThumbsUp },
  { type: "LOVE", label: "Love", Icon: Heart },
  { type: "SUPPORT", label: "Support", Icon: HandHeart },
] as const;

function CommentForm({ post, target, close }: { post: Post; target?: ForumComment; close?: () => void }) {
  const m = useModel(),
    id = useId();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const key = target?.id ?? "post";
  const body = drafts[key] ?? "";
  const setBody = (text: string) => setDrafts((current) => ({ ...current, [key]: text }));
  const label = target
    ? "Reply to " + target.author
    : m.account.loggedIn
      ? "Comment as " + m.account.name
      : "Leave a comment";
  const disabled = m.pending || post.status !== "Approved";
  return (
    <form
      className="fm-comment-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await m.addComment(post.id, body, target?.id)) {
          setBody("");
          close?.();
        }
      }}
    >
      {target && (
        <div className="fm-target">
          <span>
            Replying to <strong>{target.author}</strong> &middot; {target.body}
          </span>
          <button type="button" aria-label="Cancel reply" onClick={close}>
            <X size={17} />
          </button>
        </div>
      )}
      <label className="fm-label" htmlFor={id}>
        {label}
      </label>
      <div className="fm-reply">
        <Avatar name={m.account.name} />
        <textarea
          id={id}
          key={key}
          placeholder={target ? "Write a reply..." : "Add a comment..."}
          autoFocus={!!target}
          rows={1}
          value={body}
          disabled={disabled}
          onChange={(event) => setBody(event.target.value)}
        />
        <Button type="submit" tone="blue" disabled={disabled}>
          {target ? "Post reply" : "Post comment"}
        </Button>
      </div>
    </form>
  );
}

type ReplyControls = {
  targetId?: string;
  onReply: (id: string | undefined) => void;
};

function CommentRow({
  post,
  item,
  parent,
  targetId,
  onReply,
}: ReplyControls & { post: Post; item: ForumComment; parent?: ForumComment }) {
  const m = useModel();
  const reply = targetId === item.id;
  const disabled = post.status !== "Approved" || m.pending;
  return (
    <div className="fm-comment-row">
      <div className="fm-comment">
        <Avatar name={item.author} />
        <div>
          <strong>{item.author}</strong>
          <p>
            {parent && <span className="fm-mention">@{parent.author} </span>}
            {item.body}
          </p>
          <div className="fm-comment-actions">
            {reactions.map(({ type, label, Icon }) => (
              <button
                key={type}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={item.myReaction === type}
                disabled={disabled}
                onClick={() => m.reactToComment(post.id, item.id, item.myReaction === type ? null : type)}
              >
                <Icon size={17} fill={item.myReaction === type ? "currentColor" : "none"} />
              </button>
            ))}
            {item.reactions > 0 && (
              <span>
                {item.reactions} {item.reactions === 1 ? "reaction" : "reactions"}
              </span>
            )}
            <button
              type="button"
              disabled={disabled}
              aria-pressed={reply}
              onClick={() => {
                if (m.auth()) onReply(reply ? undefined : item.id);
              }}
            >
              Reply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const replyLimit = 2;
const threadLimit = 5;

type Branch = { item: ForumComment; children: Branch[] };

function Thread({
  post,
  branch,
  parent,
  depth = 0,
  ...controls
}: ReplyControls & {
  post: Post;
  branch: Branch;
  depth?: number;
  parent?: ForumComment;
}) {
  const { item: root, children: replies } = branch;
  const [expanded, setExpanded] = useState(false);
  const foldBranch = (depth + 1) % 5 === 0;
  const hidden = foldBranch ? replies.length : replies.length - replyLimit;
  return (
    <div className="fm-thread">
      <CommentRow
        {...controls}
        post={post}
        item={root}
        parent={parent?.parentId ? parent : undefined}
        onReply={(id) => {
          if (id && foldBranch) setExpanded(true);
          controls.onReply(id);
        }}
      />
      {!!replies.length && (
        <div className="fm-responses">
          {hidden > 0 && (
            <button className="fm-expand" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded
                ? "Collapse replies"
                : foldBranch
                  ? "Continue thread"
                  : "View " + hidden + (hidden === 1 ? " earlier reply" : " earlier replies")}
            </button>
          )}
          {(expanded ? replies : foldBranch ? [] : replies.slice(-replyLimit)).map((child) => (
            <Thread {...controls} key={child.item.id} post={post} branch={child} parent={root} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

export function Conversation({ post }: { post: Post }) {
  const [targetId, setTargetId] = useState<string>();
  const target = post.comments.find((item) => item.id === targetId);
  const [all, setAll] = useState(false);
  const branches = new Map<string, Branch>();
  const threads: Branch[] = [];
  for (const item of post.comments) branches.set(item.id, { item, children: [] });
  for (const branch of branches.values()) {
    const parent = branch.item.parentId && branches.get(branch.item.parentId);
    if (parent) parent.children.push(branch);
    else threads.push(branch);
  }
  return (
    <section className="fm-comments" aria-labelledby="fm-comments-title">
      <h2 id="fm-comments-title">Join the conversation ({post.comments.length})</h2>
      {threads.length > threadLimit && (
        <button className="fm-expand" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Collapse comments" : "View earlier comments (" + (threads.length - threadLimit) + ")"}
        </button>
      )}
      {(all ? threads : threads.slice(-threadLimit)).map((thread) => (
        <Thread key={thread.item.id} post={post} targetId={targetId} onReply={setTargetId} branch={thread} />
      ))}
      <CommentForm post={post} target={target} close={() => setTargetId(undefined)} />
    </section>
  );
}
