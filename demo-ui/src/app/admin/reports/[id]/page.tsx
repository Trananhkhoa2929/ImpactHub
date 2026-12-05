import ReportDetail from '@/components/screens/ReportDetail';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReportDetail key={id} id={id} />;
}
