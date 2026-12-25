'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';
import { useDash } from './DashContext';

export interface SalesReport {
  days: number;
  summary: { income: number; orders: number; avgOrder: number; verifiedCount: number; awaitingVerification: number; unpaidCount: number; unpaidAmount: number; refunded: number; customers: number };
  byMethod: Record<string, number>;
  topFoods: { itemId: string; name: string; qty: number; revenue: number }[];
  customers: { name: string; phone: string; orders: number; spent: number; lastAt: string; favourites: { name: string; qty: number }[]; orderIds: string[] }[];
  orders: Order[];
  totalMatching: number;
}


export function useSalesReport(days: number, q = '') {
  const { token, guard, orders: live } = useDash();
  const [data, setData] = useState<SalesReport | null>(null);
  const load = useCallback(() => api<SalesReport>(`/staff/history?days=${days}&q=${encodeURIComponent(q)}`, { token }).then(setData).catch(guard), [days, q, token, guard]);
  useEffect(() => { load(); const t = setInterval(load, 30_000); return () => clearInterval(t); }, [load]);
  useEffect(() => { load(); }, [live, load]);   // refresh when the live board changes
  return data;
}

