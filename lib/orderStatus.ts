import type { Order, OrderStatus } from './types';

export const TERMINAL: OrderStatus[] = ['completed', 'rejected', 'cancelled'];
export const isActive = (s: OrderStatus) => !TERMINAL.includes(s);
/** Picked up but not paid yet — the customer still has to settle the bill. */
export const payDue = (o: { status: OrderStatus; payment: { status: string } }) => o.status === 'completed' && o.payment.status !== 'paid';
/** Still needs the customer's attention: being made, or waiting to be paid. */
export const isOpen = (o: { status: OrderStatus; payment: { status: string } }) => isActive(o.status) || payDue(o);

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Waiting for approval', approved: 'Approved', preparing: 'Being cooked', ready: 'Ready',
  completed: 'Picked up · pay at the end', rejected: 'Declined', cancelled: 'Cancelled',
};
export const STATUS_TONE: Record<OrderStatus, string> = {
  pending: 'bg-amber-100 text-amber-800', approved: 'bg-sky-100 text-sky-800', preparing: 'bg-orange-100 text-orange-800',
  ready: 'bg-green-100 text-green-800', completed: 'bg-coffee-100 text-coffee-800', rejected: 'bg-red-100 text-red-700', cancelled: 'bg-stone-200 text-stone-700',
};

/** Human label for how an order was (or will be) paid: "Digital wallet · eSewa" or "Cash". */
export function payLabel(p: { method: string | null; wallet?: string | null; receivedAs?: string }) {
  const m = p.receivedAs ?? p.method;
  if (m === 'wallet' || m === 'qr') return p.wallet ? `Digital wallet · ${p.wallet}` : 'Digital wallet';
  if (m === 'card') return 'Card';
  return 'Cash';
}

/** The notification a customer gets when their order moves to a new status. */
export function statusMessage(o: Pick<Order, 'status' | 'code' | 'type' | 'rejectReason'>) {
  const pre = o.type === 'preorder';
  switch (o.status) {
    case 'approved': return { title: 'Order approved', body: pre ? `Order ${o.code} is confirmed. We’ll start cooking just before you arrive.` : `Order ${o.code} is approved and in the kitchen queue.` };
    case 'preparing': return { title: 'Cooking now', body: `The kitchen has started on order ${o.code}.` };
    case 'ready': return { title: 'Your order is ready!', body: pre ? `Order ${o.code} is hot and waiting at your table.` : `Order ${o.code} is ready — please collect it at the counter and show your code.` };
    case 'completed': return { title: 'Enjoy your meal', body: `Order ${o.code} is picked up. When you’re done, pay at the end — open the order to pay.` };
    case 'rejected': return { title: 'Order declined', body: o.rejectReason ? `Order ${o.code}: ${o.rejectReason}` : `Sorry, we couldn’t take order ${o.code}.` };
    case 'cancelled': return { title: 'Order cancelled', body: `Order ${o.code} was cancelled.` };
    default: return null;
  }
}
