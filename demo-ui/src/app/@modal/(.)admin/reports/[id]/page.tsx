import ReportDetail from '@/components/screens/ReportDetail';
import { ReviewSheet } from '@/components/ui/ReviewSheet';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReviewSheet title="Review reported post"><ReportDetail key={id} id={id} /></ReviewSheet>;
}
