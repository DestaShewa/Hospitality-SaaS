import { redirect } from 'next/navigation';

interface MenuIndexPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function MenuIndexPage({ params }: MenuIndexPageProps) {
  const { businessId } = await params;
  redirect(`/dashboard/${businessId}/menu/categories`);
}
