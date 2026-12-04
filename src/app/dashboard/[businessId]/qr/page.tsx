import { redirect } from 'next/navigation';

interface PreviousQrPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function PreviousQrPage({ params }: PreviousQrPageProps) {
  const { businessId } = await params;
  redirect(`/dashboard/${encodeURIComponent(businessId)}/qr-code`);
}
