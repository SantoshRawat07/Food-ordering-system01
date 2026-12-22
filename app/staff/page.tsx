import { redirect } from 'next/navigation';

// The staff console moved to the dashboard (sign in at /login).
export default function StaffRedirect() {
  redirect('/dashboard');
}
