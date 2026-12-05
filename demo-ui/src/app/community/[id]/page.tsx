import CommunityDetail from '@/components/screens/CommunityDetail';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CommunityDetail key={id} id={id} />;
}
