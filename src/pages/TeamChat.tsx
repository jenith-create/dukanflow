import { useEffect, useState } from 'react';
import { MessageSquare, Send, Pin, CheckCircle2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface ChatMsg {
  id: string;
  sender_name: string;
  body: string;
  is_pinned: boolean;
  is_resolved: boolean;
  created_at: string;
}

export default function TeamChat({ shopId, profile }: { shopId: string; profile: any }) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');

  const loadMsgs = async () => {
    const { data } = await supabase
      .from('chat_messages')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(50);
    setMessages((data || []) as ChatMsg[]);
  };

  useEffect(() => {
    loadMsgs();
    const channel = supabase
      .channel('chat-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, () => loadMsgs())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const sendMsg = async () => {
    if (!text.trim()) return;
    const { error } = await supabase.from('chat_messages').insert({
      shop_id: shopId,
      sender_id: profile.id,
      sender_name: profile.full_name,
      body: text.trim(),
    });
    if (error) return alert(error.message);
    setText('');
  };

  const toggleFlag = async (msg: ChatMsg, field: 'is_pinned' | 'is_resolved') => {
    await supabase.from('chat_messages').update({ [field]: !msg[field] }).eq('id', msg.id);
  };

  return (
    <div className="p-4 max-w-3xl mx-auto space-y-4">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2">
          <MessageSquare className="w-6 h-6 text-brand-600" /> Team Chat
        </h2>
        <p className="text-xs text-slate-500">Pin important answers or mark questions resolved</p>
      </div>

      <div className="bg-white p-3 rounded-2xl border border-slate-200 flex gap-2 shadow-sm">
        <input
          className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-brand-500"
          placeholder="Write a message or question..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMsg()}
        />
        <button
          onClick={sendMsg}
          className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center gap-1"
        >
          <Send className="w-4 h-4" /> Send
        </button>
      </div>

      <div className="space-y-2">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`bg-white p-4 rounded-2xl border space-y-2 ${
              m.is_pinned ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200'
            } ${m.is_resolved ? 'opacity-65' : ''}`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900">{m.sender_name}</span>
              <span className="text-slate-400">
                {new Date(m.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <p className="text-sm text-slate-800">{m.body}</p>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => toggleFlag(m, 'is_pinned')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 border ${
                  m.is_pinned ? 'bg-brand-600 text-white border-brand-600' : 'text-slate-600 border-slate-200'
                }`}
              >
                <Pin className="w-3 h-3" /> {m.is_pinned ? 'Pinned' : 'Pin'}
              </button>
              <button
                onClick={() => toggleFlag(m, 'is_resolved')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 border ${
                  m.is_resolved ? 'bg-emerald-600 text-white border-emerald-600' : 'text-slate-600 border-slate-200'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" /> {m.is_resolved ? 'Resolved' : 'Mark Resolved'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}