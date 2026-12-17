import { redirect } from 'next/navigation';

export default async function OutletsPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  redirect(`/dashboard/${encodeURIComponent(businessId)}/menus`);
}
