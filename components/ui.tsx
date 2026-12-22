import { AlertCircle, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="grid place-items-center gap-3 py-24 text-coffee-800/70" role="status">
      <Loader2 className="size-8 animate-spin text-coffee-600" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function ErrorBox({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

export function Stars({ value, onChange, size = 'size-9' }: { value: number; onChange?: (n: number) => void; size?: string }) {
  return (
    <div className="flex gap-1" role={onChange ? 'radiogroup' : 'img'} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(n)}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          className={`${onChange ? 'cursor-pointer transition hover:scale-110' : 'cursor-default'}`}
        >
          <svg viewBox="0 0 24 24" className={`${size} ${n <= value ? 'fill-amber-400 text-amber-400' : 'fill-stone-100 text-stone-300'}`} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
            <path d="M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.6l-5.8 3.1 1.1-6.5L2.6 9.6l6.5-.9z" />
          </svg>
        </button>
      ))}
    </div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-sky-100 text-sky-800',
  preparing: 'bg-orange-100 text-orange-800',
  ready: 'bg-green-600 text-white',
  completed: 'bg-stone-100 text-stone-600',
  rejected: 'bg-red-100 text-red-700',
  cancelled: 'bg-stone-100 text-stone-500',
};
const STATUS_LABEL: Record<string, string> = {
  pending: 'Awaiting approval', approved: 'In kitchen queue', preparing: 'Cooking', ready: 'Ready to pick up',
  completed: 'Picked up', rejected: 'Declined', cancelled: 'Cancelled',
};
export function StatusBadge({ status }: { status: string }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status] ?? status}</span>;
}
