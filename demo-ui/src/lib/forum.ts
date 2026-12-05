import { request } from '@/lib/api';

export type Reaction = 'LIKE' | 'LOVE' | 'SUPPORT';
export type ForumPost = {
  id: string;
  authorName: string;
  content: string;
  createdAt: string;
  imageUrl: string | null;
  isAuthor: boolean;
  commentCount: number;
  reactionCount: number;
  myReaction: Reaction | null;
  reported: boolean;
};
export type PostDetail = ForumPost & {
  comments: { id: string; authorName: string; content: string; createdAt: string }[];
};
type ReportedPost = Pick<ForumPost, 'id' | 'authorName' | 'content'> & { reportCount: number; reportedAt: string };
type ReportDetail = ForumPost & { reports: { id: string; reason: string; createdAt: string }[] };
export type ModerationAction = 'HIDDEN' | 'REMOVED' | 'DISMISSED';

const postPath = (id: string) => '/posts/' + encodeURIComponent(id);
const reportPath = (id: string) => '/admin/reports/' + encodeURIComponent(id);

export const forum = {
  list: (query: string, page: number) => request<{ items: ForumPost[]; hasMore: boolean }>(
    'GET', '/posts?' + new URLSearchParams({ page: String(page), ...(query ? { q: query } : {}) })
  ),
  get: (id: string) => request<PostDetail>('GET', postPath(id)),
  publish: (content: string, image: File | null) => {
    const form = new FormData();
    form.set('content', content);
    if (image) form.set('image', image);
    return request<PostDetail>('POST', '/posts', form);
  },
  edit: (id: string, content: string) => request<PostDetail>('PATCH', postPath(id), { content }),
  remove: (id: string) => request<void>('DELETE', postPath(id)),
  comment: (id: string, content: string) => request<PostDetail>('POST', postPath(id) + '/comments', { content }),
  react: (id: string, type: Reaction | null) => request<PostDetail>('PUT', postPath(id) + '/reaction', { type }),
  report: (id: string, reason: string) => request<PostDetail>('POST', postPath(id) + '/reports', { reason }),
  listReported: () => request<ReportedPost[]>('GET', '/admin/reports'),
  getReported: (id: string) => request<ReportDetail>('GET', reportPath(id)),
  moderate: (id: string, action: ModerationAction) => request<void>('POST', reportPath(id) + '/decision', { action }),
};
