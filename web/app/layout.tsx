import type { Metadata } from 'next';
import './globals.css';
import SessionProvider from '@/components/SessionProvider';
import TamaguiProvider from '@/components/TamaguiProvider';

export const metadata: Metadata = {
  title: 'SplitPal',
  description: 'Split expenses with friends',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <TamaguiProvider>
          <SessionProvider>{children}</SessionProvider>
        </TamaguiProvider>
      </body>
    </html>
  );
}
