'use client';
import { useDash } from '@/components/dashboard/DashContext';
import { FeedbackPanel } from '@/components/dashboard/panels';

export default function Page() {
  const { token } = useDash();
  return <FeedbackPanel token={token} />;
}
