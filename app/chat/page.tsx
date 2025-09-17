import FileDrop from '@/components/FileDrop';
import Chat from '@/components/Chat';

export default function Page(){
  return (
    <div className="max-w-5xl mx-auto p-4 grid gap-4">
      <h1 className="text-2xl font-bold">Cooper AI Assistant</h1>
      <FileDrop/>
      <Chat/>
    </div>
  );
}
