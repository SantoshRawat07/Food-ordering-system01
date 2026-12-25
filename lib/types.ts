export type OrderStatus = 'pending' | 'approved' | 'preparing' | 'ready' | 'completed' | 'rejected' | 'cancelled';
export type OrderType = 'dine-in' | 'preorder';
export type TableStatus = 'available' | 'occupied' | 'reserved';

export interface Config {
  name: string;
  currency: string;
  taxRate: number;
  wifiSsid: string;
  contact: { phone: string; email: string; address: string; mapUrl: string; hours: string };
  banner: string | null;
  minLeadMinutes: number;
  feedbackTags: string[];
  smsMode: 'live' | 'demo';
}

export interface Category { id: string; name: string; icon: string }
export interface MenuItem {
  id: string; category: string; name: string; desc: string; price: number;
  prep: number; icon: string; image?: string; veg: boolean; available: boolean; popular: boolean; sold?: number;
}

export interface CafeTable {
  id: number; label: string; zone: string; seats: number;
  shape: 'round' | 'square' | 'long';
  x: number; z: number; facing: number;
  features: string[]; blurb: string; status: TableStatus;
}

export interface OrderLine { itemId: string; name: string; price: number; qty: number; note: string; icon: string; added?: boolean; addedAt?: string; addStatus?: 'pending' | 'approved' | 'rejected'; rejectReason?: string }

export interface Feedback { rating: number; comment: string; tags: string[]; at: string }

export interface Order {
  demo?: boolean;
  id: string; code: string; type: OrderType; tableId: number;
  table: { id: number; label: string; zone: string } | null;
  customer: { name: string; phone: string };
  items: OrderLine[]; note: string;
  subtotal: number; tax: number; total: number;
  status: OrderStatus;
  payment: { status: 'unpaid' | 'cash-due' | 'paid' | 'refunded'; method: 'card' | 'wallet' | 'counter' | null; wallet?: string | null; tip: number; amount: number; paidAt: string | null; ref: string | null; receivedAs?: string; verified?: { by: string; at: string; amount: number; note: string } | null };
  createdAt: string; arrivalAt: string | null; startCookingAt: string | null;
  prepMinutes: number; etaAt: string | null;
  approvedAt: string | null; preparingAt: string | null; readyAt: string | null; completedAt: string | null;
  atCafe?: boolean; additionsPending?: number; alertSeq?: number; additionLog?: { at: string; text: string }[];
  arrived: boolean; released: boolean; rejectReason: string | null;
  feedback: Feedback | null;
  history: { status: OrderStatus; at: string }[];
  paymentLog?: { at: string; by: string; event: string }[];
  ahead: number;
}

export interface StaffStats { tables: number; ordersToday: number; revenueToday: number; pending: number; activeTables: number; rating: number | null }
export interface FeedbackRow extends Feedback { orderId: string; code: string; name: string; table?: string }
export interface Sms { id?: string; to?: string; body: string; at: string; status?: string }
