'use client';
import { useDash } from '@/components/dashboard/DashContext';
import { OrdersBoard } from '@/components/dashboard/panels';

export default function Page() {
  const { orders, token, guard } = useDash();
  return <OrdersBoard orders={orders} token={token} guard={guard} />;
}
