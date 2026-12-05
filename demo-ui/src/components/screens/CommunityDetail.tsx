'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import { Btn, Panel, Textarea } from '@/components/ui/Primitives';
import { useImpact } from '@/components/state/context';
import { errorText, useForumQuery } from '@/components/state/forum';
import { ApiError, getToken } from '@/lib/api';
import { forum, type PostDetail, type Reaction } from '@/lib/forum';

const reactions: { type: Reaction; label: string }[] = [
  { type: 'LIKE', label: 'Like' }, { type: 'LOVE', label: 'Love' }, { type: 'SUPPORT', label: 'Support' },
];
const titles = { edit: 'Edit post', delete: 'Delete post?', report: 'Report post' };

export default function CommunityDetail({ id }: { id: string }) {
  const { setModal, go, flash } = useImpact();
  const result = useForumQuery(id, () => forum.get(id));
  const [comment, setComment] = useState('');
  const [dialog, setDialog] = useState<keyof typeof titles | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [share, setShare] = useState('');
  const post = result.data;

  function requireLogin() {
    if (getToken()) return true;
    setModal('login');
    return false;
  }

  async function save(action: () => Promise<PostDetail | void>) {
    if (busy || !requireLogin()) return false;
    setBusy(true);
    setError('');
    try {
      const updated = await action();
      if (updated) result.replace(updated);
      setDialog(null);
      return true;
    } catch (failure) {
      setError(errorText(failure));
      if (failure instanceof ApiError && failure.status === 401) {
        setDialog(null);
        setModal('login');
      }
      return false;
    } finally {
      setBusy(false);
    }
  }

  function showDialog(kind: keyof typeof titles) {
    if (!requireLogin()) return;
    setError('');
    setText(kind === 'edit' ? post?.content ?? '' : '');
    setDialog(kind);
  }

  async function submitDialog() {
    if (dialog === 'edit') {
      if (await save(() => forum.edit(id, text))) flash('Post updated.');
    } else if (dialog === 'report') {
      if (await save(() => forum.report(id, text))) flash('Report submitted.');
    } else if (await save(() => forum.remove(id))) {
      go('/community');
      flash('Post deleted.');
    }
  }

  return <>
    <Link className="textlink" href="/community">Back to forum</Link>
    {result.loading && <p role="status">Loading post…</p>}
    {result.error && <Panel><p role="alert">{result.error}</p><Btn onClick={result.retry}>Try again</Btn></Panel>}
    {post && <div className="post-detail">
      <Panel className="article-story">
        <h1>Post by {post.authorName}</h1>
        <time dateTime={post.createdAt}>{new Date(post.createdAt).toLocaleString()}</time>
        <p className="longtext">{post.content}</p>
        {post.imageUrl && <Image className="post-upload" src={post.imageUrl} alt="Post attachment"
          width={800} height={450} unoptimized />}
        <p className="small muted">{post.reactionCount} reactions · {post.commentCount} comments</p>
        <div className="post-actions">
          {reactions.map(({ type, label }) => <button type="button" key={type} disabled={busy}
            aria-pressed={post.myReaction === type}
            onClick={() => void save(() => forum.react(id, post.myReaction === type ? null : type))}>{label}</button>)}
          <button type="button" onClick={() => {
            if (!requireLogin()) return;
            setShare(new URL('/community/' + id, window.location.origin).href);
          }}>Share</button>
        </div>
        {share && <div className="field"><label htmlFor="forum-share-link">Share link</label>
          <input id="forum-share-link" value={share} readOnly onFocus={event => event.target.select()} />
          <Btn kind="outline" onClick={async () => {
            try { await navigator.clipboard.writeText(share); flash('Link copied.'); }
            catch { flash('Select the share link and copy it manually.'); }
          }}>Copy link</Btn></div>}
        <div className="flex">
          {post.isAuthor && <>
            <Btn kind="outline" disabled={busy} onClick={() => showDialog('edit')}>Edit post</Btn>
            <Btn kind="outline" disabled={busy} onClick={() => showDialog('delete')}>Delete post</Btn>
          </>}
          {!post.isAuthor && getToken() && <Btn kind="outline" disabled={busy || post.reported}
            onClick={() => showDialog('report')}>{post.reported ? 'Reported' : 'Report post'}</Btn>}
        </div>
      </Panel>
      <Panel className="discussion-section">
        <h2>Comments ({post.commentCount})</h2>
        {!post.comments.length && <p>No comments yet.</p>}
        {post.comments.map(entry => <div className="comment" key={entry.id}><div>
          <strong>{entry.authorName}</strong><p className="longtext">{entry.content}</p>
        </div></div>)}
        <Textarea label="Write a comment" value={comment} onChange={setComment} />
        <p className="small muted">{[...comment.trim()].length}/1,000 characters</p>
        <Btn disabled={busy || !comment.trim() || [...comment.trim()].length > 1000} onClick={async () => {
          if (await save(() => forum.comment(id, comment))) setComment('');
        }}>Post comment</Btn>
        {error && !dialog && <p role="alert">{error}</p>}
      </Panel>
    </div>}
    <Dialog.Root open={!!dialog} onOpenChange={open => {
      if (!open && !busy) { setDialog(null); setError(''); }
    }}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay global-overlay" />
        <Dialog.Content className="modal global-dialog">
          <Dialog.Title>{dialog && titles[dialog]}</Dialog.Title>
          <Dialog.Description>{dialog === 'delete' ? 'The post will disappear from the public forum.' :
            dialog === 'edit' ? 'Update the text of your post.' : 'Tell moderators why you are reporting this post.'}</Dialog.Description>
          {dialog !== 'delete' && <Textarea label={dialog === 'edit' ? 'Post content' : 'Reason'} value={text} onChange={setText}/>}
          {error && <p role="alert">{error}</p>}
          <div className="flex">
            <Dialog.Close asChild><button className="btn btn-outline" type="button" disabled={busy}>Cancel</button></Dialog.Close>
            <Btn kind={dialog === 'delete' ? 'danger' : 'primary'} disabled={busy ||
              (dialog !== 'delete' && (!text.trim() || [...text.trim()].length > (dialog === 'edit' ? 5000 : 500)))}
              onClick={submitDialog}>{busy ? 'Saving…' : dialog === 'delete' ? 'Delete post' :
                dialog === 'edit' ? 'Save changes' : 'Send report'}</Btn>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </>;
}
