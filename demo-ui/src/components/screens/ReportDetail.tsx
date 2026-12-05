'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Btn, Panel } from '@/components/ui/Primitives';
import { useImpact } from '@/components/state/context';
import { errorText, useForumQuery } from '@/components/state/forum';
import { forum, type ModerationAction } from '@/lib/forum';

export default function ReportDetail({ id }: { id: string }) {
  const { go, flash } = useImpact();
  const result = useForumQuery(id, () => forum.getReported(id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [decision, setDecision] = useState<ModerationAction>('DISMISSED');

  async function resolve() {
    setBusy(true);
    setError('');
    try {
      await forum.moderate(id, decision);
      go('/admin/reports');
      flash('Moderation decision saved.');
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  const post = result.data;
  return <>
    <Link className="textlink" href="/admin/reports">Back to reports</Link>
    <div className="page-heading"><h1>Review reported post</h1></div>
    {result.loading && <p role="status">Loading post…</p>}
    {result.error && <Panel><p role="alert">{result.error}</p><Btn onClick={result.retry}>Try again</Btn></Panel>}
    {post && <Panel>
      <h2>Post by {post.authorName}</h2>
      <p className="longtext">{post.content}</p>
      {post.imageUrl && <Image className="post-upload" src={post.imageUrl} alt="Post attachment"
        width={800} height={450} unoptimized />}
      <h3>Reasons submitted</h3>
      <ul>{post.reports.map(report => <li key={report.id}>{report.reason}</li>)}</ul>
      <label className="field">Decision
        <select disabled={busy} value={decision} onChange={event => setDecision(event.target.value as ModerationAction)}>
          <option value="DISMISSED">Dismiss reports and keep post public</option>
          <option value="HIDDEN">Hide post</option>
          <option value="REMOVED">Remove post</option>
        </select>
      </label>
      {error && <p role="alert">{error}</p>}
      <Btn disabled={busy} onClick={resolve}>{busy ? 'Saving…' : 'Confirm decision'}</Btn>
    </Panel>}
  </>;
}
