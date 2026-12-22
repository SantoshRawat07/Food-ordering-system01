'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getAuth, onAuthChange, type Auth } from '@/lib/session';
import { DashProvider } from '@/components/dashboard/DashContext';
import { Shell } from '@/components/dashboard/Shell';
import { PasswordModal } from '@/components/dashboard/PasswordForm';
import { Spinner } from '@/components/ui';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [auth, setAuthState] = useState<Auth | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const sync = () => {
      const a = getAuth();
      setAuthState(a); setChecked(true);
      if (!a) router.replace('/login');
    };
    sync();
    return onAuthChange(sync);
  }, [router]);

  const pathname = usePathname();
  const adminOnly = ['/dashboard/menu', '/dashboard/floor', '/dashboard/history', '/dashboard/team', '/dashboard/settings'];
  const blocked = !!auth && auth.user.role !== 'admin' && adminOnly.some((p) => pathname.startsWith(p));
  useEffect(() => { if (blocked) router.replace('/dashboard'); }, [blocked, router]);

  if (!checked || !auth || blocked) return <Spinner label="Opening your dashboard…" />;
  return (
    <DashProvider auth={auth}>
      <Shell>{auth.user.mustChange ? null : children}</Shell>
      {auth.user.mustChange && <PasswordModal token={auth.token} forced onClose={() => {}} />}
    </DashProvider>
  );
}
