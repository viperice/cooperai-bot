'use client';
import { useState, useRef, useEffect } from 'react';

type M = { role:'user'|'assistant'|'error'; content:string };

export default function Chat() {
  const [m,setM]=useState<M[]>([]);
  const [inp,setInp]=useState('');
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(()=>{ endRef.current?.scrollIntoView({behavior:'smooth'}); }, [m]);

  async function send(){
    if(!inp.trim()) return;
    const next=[...m,{role:'user',content:inp} as M];
    setM(next); setInp('');
    try{
      const r=await fetch('/api/chat',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({messages:next})
      });
      const j=await r.json();
      if(!r.ok){
        setM([...next,{role:'error',content:j.error || 'Something went wrong'}]);
        return;
      }
      setM([...next,{role:'assistant',content:j.content || '(no content)'}]);
    }catch(err:any){
      setM([...next,{role:'error',content: err?.message || 'Network error'}]);
    }
  }

  return (
    <div className="border rounded-2xl p-4 bg-white shadow-sm">
      <div className="h-96 overflow-y-auto space-y-4 pr-2">
        {m.map((x,i)=>(
          <div key={i} className={`flex ${x.role==='user'?'justify-end':''}`}>
            <div className={`max-w-[80%] px-4 py-3 rounded-2xl shadow-sm ${
              x.role==='user'?'bg-blue-600 text-white ml-4':
              x.role==='assistant'?'bg-gray-50 text-gray-800 mr-4 border border-gray-200':
              'bg-red-50 text-red-800 mr-4 border border-red-200'
            }`}>
              <div className="whitespace-pre-wrap break-words leading-relaxed">
                {x.content}
              </div>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <div className="flex gap-3 mt-4 pt-4 border-t border-gray-100">
        <input 
          className="flex-1 border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          value={inp} 
          onChange={e=>setInp(e.target.value)}
          onKeyDown={e=>e.key==='Enter'&&send()}
          placeholder="Ask about bats, repairs, SPIF, etc." 
        />
        <button 
          onClick={send} 
          disabled={!inp.trim()}
          className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
        >
          Send
        </button>
      </div>
    </div>
  );
}
