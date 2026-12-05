'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Plus, Search } from 'lucide-react';
import { Btn, Panel } from '@/components/ui/Primitives';
import { useImpact } from '@/components/state/context';
import { useForumQuery } from '@/components/state/forum';
import { getToken } from '@/lib/api';
import { forum } from '@/lib/forum';
import { avatar } from '@/lib/presentation';

export default function CommunityList() {
  const { path, search, go, setModal } = useImpact();
  const isSearch = path.endsWith('/search');
  const query = isSearch ? search.trim() : '';
  const [draft, setDraft] = useState<string | null>(null);
  const [searchError, setSearchError] = useState('');
  const [pagination, setPagination] = useState({ query, page: 1 });
  const page = pagination.query === query ? pagination.page : 1;
  const result = useForumQuery(JSON.stringify([query, page]), () => forum.list(query, page));
  const startPost = () => getToken() ? go('/community/create') : setModal('login');

  return <div className="human-community-page">
    <div className="page-heading community-heading">
      <h1>{isSearch ? 'Search the forum' : 'Community forum'}</h1>
    </div>
    <form className="filter-row community-search-row" onSubmit={event => {
      event.preventDefault();
      if (!getToken()) return setModal('login');
      const keyword = (draft ?? query).trim();
      if (!keyword) return setSearchError('Enter a keyword to search.');
      setSearchError('');
      setPagination({ query: keyword, page: 1 });
      go('/community/search?q=' + encodeURIComponent(keyword));
    }}>
      <label className="searchbox"><Search size={18}/><input aria-label="Search forum posts"
        maxLength={200} value={draft ?? query} onChange={event => setDraft(event.target.value)} /></label>
      <button className="btn btn-outline" type="submit">Search</button>
      {isSearch && <Link href="/community" onClick={() => { setDraft(null); setSearchError(''); }}>Clear search</Link>}
    </form>
    {searchError && <p role="alert">{searchError}</p>}
    <div className="between community-toolbar">
      <h2>{isSearch ? 'Search results' : 'Recent posts'}</h2>
      <Btn onClick={startPost}><Plus size={17}/> Create post</Btn>
    </div>
    {result.loading && <p role="status">Loading posts…</p>}
    {result.error && <Panel><p role="alert">{result.error}</p><Btn onClick={result.retry}>Try again</Btn></Panel>}
    {result.data && <div className="forum-list">
      {result.data.items.length === 0 && <Panel>{query ? 'No posts match your search.' : 'There are no posts yet.'}</Panel>}
      {result.data.items.map(post => <Panel className="post-card" key={post.id}>
        <div className="author"><span className="avatar" aria-hidden="true">{avatar(post.authorName)}</span>
          <div><strong>{post.authorName}</strong><small>{new Date(post.createdAt).toLocaleDateString()}</small></div></div>
        <div className="post-preview-content">
          <p className="post-preview-copy longtext">{post.content.length > 260 ? post.content.slice(0, 260) + '…' : post.content}</p>
          {post.imageUrl && <Image className="post-thumbnail" src={post.imageUrl} alt="Post attachment" width={144} height={96} unoptimized />}
        </div>
        <div className="between post-preview-footer">
          <span>{post.reactionCount} reactions · {post.commentCount} comments</span>
          <Link className="textlink" href={'/community/' + post.id} aria-label={'Read post by ' + post.authorName}>Read post</Link>
        </div>
      </Panel>)}
      <div className="flex">
        {page > 1 && <Btn kind="outline" onClick={() => setPagination({ query, page: page - 1 })}>Previous page</Btn>}
        {result.data.hasMore && <Btn kind="outline" onClick={() => setPagination({ query, page: page + 1 })}>Next page</Btn>}
      </div>
    </div>}
  </div>;
}
