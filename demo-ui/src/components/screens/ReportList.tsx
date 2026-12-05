'use client';

import Link from 'next/link';
import { Btn, Panel } from '@/components/ui/Primitives';
import { useForumQuery } from '@/components/state/forum';
import { forum } from '@/lib/forum';

export default function ReportList() {
  const result = useForumQuery('reported-posts', forum.listReported);
  return <>
    <div className="page-heading"><h1>Reported posts</h1></div>
    {result.loading && <p role="status">Loading reports…</p>}
    {result.error && <Panel><p role="alert">{result.error}</p><Btn onClick={result.retry}>Try again</Btn></Panel>}
    {result.data?.length === 0 && <Panel>No posts awaiting review.</Panel>}
    {result.data?.map(post => <Panel key={post.id}>
      <h2>Post by {post.authorName}</h2>
      <p className="longtext">{post.content.slice(0, 200)}{post.content.length > 200 && '…'}</p>
      <p>{post.reportCount} open {post.reportCount === 1 ? 'report' : 'reports'}</p>
      <Link className="textlink" href={'/admin/reports/' + post.id}>Review post</Link>
    </Panel>)}
  </>;
}
