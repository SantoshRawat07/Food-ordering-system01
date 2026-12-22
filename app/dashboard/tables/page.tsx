'use client';
import { useDash } from '@/components/dashboard/DashContext';
import { TablesPanel } from '@/components/dashboard/panels';

export default function Page() {
  const { orders, token, guard } = useDash();
  return <TablesPanel orders={orders} token={token} guard={guard} />;
}
