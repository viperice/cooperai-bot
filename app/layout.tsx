import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Cooper AI Assistant',
  description: 'Phase 1: Chat + PDF RAG (no Shopify)'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-gray-900">{children}</body>
    </html>
  );
}
