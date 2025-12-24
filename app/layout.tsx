import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'EquiSense Web',
  description: 'ROI Analytics Platform for Horse Racing Data',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

