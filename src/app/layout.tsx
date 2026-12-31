import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VRUSHABADRI TOWERS — Maintenance & Resident Portal',
  description: 'Resident & Admin Maintenance Portal for VRUSHABADRI TOWERS',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 min-h-screen">{children}</body>
    </html>
  );
}
