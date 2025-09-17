import Link from 'next/link';

export default function Home() {
  return (
    <main className="max-w-5xl mx-auto p-6">
      <h1 className="text-3xl font-bold">Cooper AI Assistant</h1>
      <p className="mt-2 text-gray-600">Phase 1: Chat + PDF upload with RAG. Shopify coming in Phase 2.</p>
      <Link href="/chat" className="inline-block mt-6 px-4 py-2 rounded-xl bg-black text-white">Open Chat</Link>
    </main>
  );
}
