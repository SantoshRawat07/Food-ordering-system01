'use client';
import { useDash } from '@/components/dashboard/DashContext';
import { GalleryPanel } from '@/components/dashboard/panels';

export default function Page() {
  const { token, guard } = useDash();
  return <GalleryPanel token={token} guard={guard} />;
}
