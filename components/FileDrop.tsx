'use client';
import { useState } from 'react';

export default function FileDrop() {
  const [msg, setMsg] = useState('');

  async function onFile(f: File){
    let sessionId = localStorage.getItem('sessionId');
    const userData = localStorage.getItem('user');
    
    if (!sessionId) {
      setMsg('Error: Not authenticated. Please login again.');
      return;
    }

    // In development, try to restore session if it's invalid
    if (process.env.NODE_ENV === 'development' && userData) {
      try {
        const verifyResponse = await fetch('/api/auth/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, userData: JSON.parse(userData) })
        });
        
        if (verifyResponse.ok) {
          const verifyData = await verifyResponse.json();
          if (verifyData.sessionId && verifyData.sessionId !== sessionId) {
            // Session was restored with new ID
            sessionId = verifyData.sessionId;
            localStorage.setItem('sessionId', verifyData.sessionId);
          }
        }
      } catch (e) {
        console.log('Session verification failed, proceeding with upload attempt');
      }
    }

    // Ensure sessionId is still valid after potential restoration
    if (!sessionId) {
      setMsg('Error: Session restoration failed. Please login again.');
      return;
    }

    const fd = new FormData(); 
    fd.append('file', f);
    fd.append('userData', userData || '');
    setMsg('Uploading...');
    
    const r = await fetch('/api/upload', { 
      method: 'POST', 
      body: fd,
      headers: {
        'x-session-id': sessionId
      }
    });
    const j = await r.json();
    
    // Check if session was restored
    if (j.sessionId && j.sessionId !== sessionId) {
      localStorage.setItem('sessionId', j.sessionId);
    }
    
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
