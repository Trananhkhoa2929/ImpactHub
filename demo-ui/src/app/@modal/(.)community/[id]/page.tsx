import CommunityDetail from '@/components/screens/CommunityDetail';
import { PostPreview } from '@/components/ui/PostPreview';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PostPreview><CommunityDetail key={id} id={id} /></PostPreview>;
}
