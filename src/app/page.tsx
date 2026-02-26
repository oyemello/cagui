'use client';
import { useState, useCallback } from 'react';
import { ChatThread } from '@/components/chat/ChatThread';
import { ChatInput } from '@/components/chat/ChatInput';
import { Trello, BookOpen } from 'lucide-react';

let msgId = 0;
const nextId = () => String(++msgId);

// Jira and Confluence are always active — no manual toggling needed
const ACTIVE_SOURCES = ['jira', 'confluence'];

export default function Home() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  const applyActions = useCallback(async (actions, setResults) => {
    try {
      const res = await fetch('/api/jira/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actions }),
      });
      const data = await res.json();
      setResults(data);
    } catch (err) {
      setResults({
        results: [{ success: false, message: `Request failed: ${err.message}` }],
        successCount: 0,
        failureCount: 1,
      });
    }
  }, []);

  const sendMessage = useCallback(async (content) => {
    if (!content.trim() || loading) return;

    const userMsg = { id: nextId(), role: 'user', content };
    const loadingMsg = { id: nextId(), role: 'assistant', loading: true, content: '', uiSpec: null };

    setMessages(prev => [...prev, userMsg, loadingMsg]);
    setLoading(true);

    try {
      const history = [...messages, userMsg]
        .filter(m => !m.loading)
        .map(m => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: history,
          bankData: null,
          activeDataSources: ACTIVE_SOURCES,
        }),
      });

      const data = await res.json();

      setMessages(prev => prev.map(m =>
        m.id === loadingMsg.id
          ? {
              ...m,
              loading: false,
              // Use clarify question as content so it appears in history sent back to AI
              content: data.text || (data.clarify ? data.clarify.question : '') || '',
              uiSpec: data.uiSpec || null,
              clarify: data.clarify || null,
              actions: data.actions?.length ? data.actions : null,
              text: data.text || null,
            }
          : m
      ));
    } catch (err) {
      setMessages(prev => prev.map(m =>
        m.id === loadingMsg.id
          ? { ...m, loading: false, content: `Something went wrong: ${err.message}` }
          : m
      ));
    } finally {
      setLoading(false);
    }
  }, [messages, loading]);

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="flex items-center justify-between px-5 py-3 border-b border-border/50">
        <div className="flex items-center gap-2.5">
          <span className="text-sm font-bold tracking-tight text-foreground">CAGUI</span>
          <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
            Context-Aware Generative UI
          </span>
        </div>

        {/* Always-on connection status */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Trello className="h-3 w-3 text-blue-500" />
            <span className="text-[10px] text-muted-foreground">Jira</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          </div>
          <div className="flex items-center gap-1.5">
            <BookOpen className="h-3 w-3 text-violet-500" />
            <span className="text-[10px] text-muted-foreground">Confluence</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          </div>
          <div className="w-px h-3 bg-border/50" />
          <span className="text-[10px] text-muted-foreground">shadcn</span>
        </div>
      </header>

      {/* Chat thread */}
      <ChatThread messages={messages} onClarifyAnswer={sendMessage} onApplyActions={applyActions} />

      {/* Input */}
      <div className="px-4 pb-5 pt-2 border-t border-border/30">
        <div className="max-w-4xl mx-auto">
          <ChatInput
            onSend={sendMessage}
            loading={loading}
            hasMessages={messages.length > 0}
          />
          <p className="text-center text-[10px] text-muted-foreground mt-2">
            Components generated at query time · shadcn design system
          </p>
        </div>
      </div>
    </div>
  );
}
