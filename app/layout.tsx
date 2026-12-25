import type { Metadata, Viewport } from 'next';
import { Lato, Rufina } from 'next/font/google';
import './globals.css';

const rufina = Rufina({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-rufina', display: 'swap' });
const lato = Lato({ subsets: ['latin'], weight: ['300', '400', '700'], variable: '--font-lato', display: 'swap' });
import { CafeProvider } from '@/lib/cafe';
import { BottomNav, Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { MotionRoot } from '@/components/ui/motion';
import { CartUIProvider } from '@/components/cart/CartUI';
import { FeedbackProvider } from '@/lib/feedback';
import { NotifProvider } from '@/lib/notifications';
import { Announcement } from '@/components/layout/Announcement';
import { OrderBanner } from '@/components/layout/OrderNotifications';

export const metadata: Metadata = {
  title: 'Greenleaf Café — healthy food, scan & order',
  description: 'Order from your table with a QR code, pre-order on the way, and explore the café in 3D.',
};
export const viewport: Viewport = { themeColor: '#233000', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${rufina.variable} ${lato.variable}`}>
      <body className="min-h-dvh antialiased">
        <MotionRoot>
          <CafeProvider>
           <FeedbackProvider>
           <CartUIProvider>
           <NotifProvider>
            <Announcement />
            <Header />
            <OrderBanner />
            <main className="pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</main>
            <Footer />
            <BottomNav />
           </NotifProvider>
           </CartUIProvider>
           </FeedbackProvider>
          </CafeProvider>
        </MotionRoot>
      </body>
    </html>
  );
}
