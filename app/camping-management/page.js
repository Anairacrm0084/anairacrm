import { redirect } from 'next/navigation';

export default async function CampingManagement({ searchParams }) {
  const query = await searchParams;
  const params = new URLSearchParams();
  if (typeof query?.property === 'string' && query.property) params.set('property', query.property);
  const suffix = params.toString();
  redirect(`/booking-engine/camping${suffix ? `?${suffix}` : ''}`);
}
