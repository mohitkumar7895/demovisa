'use client';

import React, { useEffect, useState } from 'react';
import { Send, Flag, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDateUTC } from '@/lib/utils';

interface Conversation {
  id: number;
  conversation_code: string;
  subject: string;
  peer_names: string;
  unread_count: number;
  last_message: string | null;
  application_code: string | null;
}

interface ChatMessage {
  id: number;
  sender_user_id: number;
  sender_name: string;
  sender_type: string;
  body: string;
  created_at: string;
}

export function MessagingPanel({ currentUserId }: { currentUserId: number }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      const qs = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await fetch(`/api/conversations${qs}`);
      if (res.ok && active) {
        const json = await res.json();
        const list = json.items || [];
        setConversations(list);
        setSelectedId((prev) => prev ?? (list.length > 0 ? list[0].id : null));
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [search]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    const loadMsgs = async () => {
      const res = await fetch(`/api/conversations/${selectedId}/messages`);
      if (res.ok && active) {
        const json = await res.json();
        setMessages(json.items || []);
      }
    };
    void loadMsgs();
    const timer = setInterval(loadMsgs, 6000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [selectedId]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !draft.trim()) return;
    const res = await fetch(`/api/conversations/${selectedId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: draft }),
    });
    if (res.ok) {
      setDraft('');
      const refreshed = await fetch(`/api/conversations/${selectedId}/messages`).then((r) => r.json());
      setMessages(refreshed.items || []);
    }
  };

  const flagAbuse = async () => {
    if (!selectedId) return;
    const reason = window.prompt('Describe the abuse or compliance concern:');
    if (!reason) return;
    await fetch('/api/conversations', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId: selectedId, abuseReason: reason }),
    });
    alert('Conversation flagged for compliance review.');
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 min-h-[480px]">
      <div className="lg:col-span-4 rounded-2xl border border-royal/15 bg-white p-4 space-y-3">
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search conversations..."
        />
        {conversations.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            <MessageSquare className="mx-auto h-7 w-7 text-gold mb-2" />
            No conversations yet. Start one from an application or agent profile.
          </div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`w-full text-left rounded-xl p-3 border transition cursor-pointer ${
                  selectedId === c.id
                    ? 'border-gold bg-ivory'
                    : 'border-royal/10 hover:bg-ivory/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-midnight truncate">
                    {c.peer_names || c.subject}
                  </span>
                  {c.unread_count > 0 && (
                    <span className="rounded-full bg-gold px-1.5 py-0.5 text-[10px] font-bold text-midnight">
                      {c.unread_count}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 truncate mt-1">{c.last_message || c.application_code}</div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="lg:col-span-8 rounded-2xl border border-royal/15 bg-white flex flex-col justify-between p-4">
        {selectedId ? (
          <>
            <div className="flex items-center justify-between border-b border-royal/10 pb-3 mb-3">
              <div className="text-sm font-bold text-midnight">Encrypted Consultation Thread</div>
              <button
                type="button"
                onClick={flagAbuse}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-700 cursor-pointer"
              >
                <Flag className="h-3.5 w-3.5" /> Report Abuse
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto max-h-80 pr-2">
              {messages.map((m) => {
                const mine = m.sender_user_id === currentUserId;
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                        mine ? 'bg-midnight text-white' : 'bg-ivory text-charcoal'
                      }`}
                    >
                      <div className="font-bold text-[10px] opacity-75 mb-1">{m.sender_name}</div>
                      {m.body}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-0.5">{formatDateUTC(m.created_at)}</span>
                  </div>
                );
              })}
            </div>
            <form onSubmit={sendMessage} className="mt-4 flex gap-2 border-t border-royal/10 pt-3">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Type your secure message..."
              />
              <Button type="submit" variant="gold">
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
            Select a conversation to view encrypted messages.
          </div>
        )}
      </div>
    </div>
  );
}
