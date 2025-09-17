'use client';
import { useState } from 'react';

export default function FileDrop() {
  const [msg, setMsg] = useState('');

  async function onFile(f: File){
    const fd = new FormData(); fd.append('file', f);
    setMsg('Uploading...');
    const r = await fetch('/api/upload', { method: 'POST', body: fd });
    const j = await r.json();
    setMsg(r.ok ? `Document processed: ${j.chunks} chunks created` : j.error);
  }

  return (
    <div className="p-4 border rounded-2xl">
      <input
        type="file"
        accept="application/pdf,.txt,.md,.docx,.rtf"
        onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); }}
      />
      <p className="text-sm mt-2">{msg}</p>
    </div>
  );
}
