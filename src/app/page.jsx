'use client';
import { useState, useCallback } from 'react';
import { ChatThread } from '@/components/chat/ChatThread';
import { ChatInput } from '@/components/chat/ChatInput';
import { DataSourceBar } from '@/components/chat/DataSourceBar';
import { buildBankContext } from '@/lib/data-sources/bank';

let msgId = 0;
const nextId = () => String(++msgId);

export default function Home() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeDataSources, setActiveDataSources] = useState([]);
  const [bankData, setBankData] = useState(null); // processed bank context

  function toggleSource(key) {
    setActiveDataSources(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  }

  function handleBankFileLoad(rawData) {
    const ctx = buildBankContext(rawData);
    setBankData(ctx);
    setActiveDataSources(prev => prev.includes('bank') ? prev : [...prev, 'bank']);
  }

  const sendMessage = useCallback(async (content) => {
    if (!content.trim() || loading) return;

    const userMsg = { id: nextId(), role: 'user', content };
    const loadingMsg = { id: nextId(), role: 'assistant', loading: true, content: '', uiSpec: null };

    setMessages(prev => [...prev, userMsg, loadingMsg]);
    setLoading(true);

    try {
      // Build message history (exclude loading placeholders)
      const history = [...messages, userMsg]
        .filter(m => !m.loading)
        .map(m => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: history,
          bankData: activeDataSources.includes('bank') ? bankData : null,
          activeDataSources,
        }),
      });

      const data = await res.json();

      setMessages(prev => prev.map(m =>
        m.id === loadingMsg.id
          ? { ...m, loading: false, content: data.text || '', uiSpec: data.uiSpec || null }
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
  }, [messages, loading, activeDataSources, bankData]);

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="flex items-center justify-between px-5 py-3 border-b border-border/50">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold tracking-tight text-foreground">CAGUI</span>
          <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
            Context-Aware Generative UI
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-muted-foreground">shadcn</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        </div>
      </header>

      {/* Data source toggles */}
      <DataSourceBar
        activeDataSources={activeDataSources}
        onToggleSource={toggleSource}
        onBankFileLoad={handleBankFileLoad}
        bankLoaded={!!bankData}
        jiraStatus={activeDataSources.includes('jira') ? 'connected' : 'disconnected'}
        confluenceStatus={activeDataSources.includes('confluence') ? 'connected' : 'disconnected'}
      />

      {/* Chat thread */}
      <ChatThread messages={messages} />

      {/* Input */}
      <div className="px-4 pb-5 pt-2 border-t border-border/30">
        <div className="max-w-3xl mx-auto">
          <ChatInput
            onSend={sendMessage}
            loading={loading}
            hasMessages={messages.length > 0}
          />
          <p className="text-center text-[10px] text-muted-foreground mt-2">
            Components grounded in the shadcn design system manifest
          </p>
        </div>
      </div>
    </div>
  );
}
