'use client';
import { useDash } from '@/components/dashboard/DashContext';
import { MessagesPanel } from '@/components/dashboard/panels';

export default function Page() {
  const { token } = useDash();
  return <MessagesPanel token={token} />;
}
