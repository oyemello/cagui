'use client';
import { useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { SendHorizonal, Loader2 } from 'lucide-react';

const SUGGESTIONS = [
  'Show me my top spending categories',
  'Show open Jira issues by priority',
  'Summarize the latest Confluence page',
  'Compare this month vs last month spend',
  'Show sprint board status',
  'What bills are due this week?',
];

export function ChatInput({ onSend, loading, hasMessages }) {
  const textareaRef = useRef(null);

  useEffect(() => {
    if (!loading) textareaRef.current?.focus();
  }, [loading]);

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  function submit() {
    const val = textareaRef.current?.value?.trim();
    if (!val || loading) return;
    onSend(val);
    textareaRef.current.value = '';
    textareaRef.current.style.height = 'auto';
  }

  function handleInput(e) {
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 160) + 'px';
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Suggestion chips — only before first message */}
      {!hasMessages && (
        <div className="flex flex-wrap gap-2 justify-center px-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => onSend(s)}
              className="text-[11px] text-muted-foreground border border-border/60 rounded-full px-3 py-1 hover:border-border hover:text-foreground hover:bg-accent transition-all"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input row */}
      <div className="flex items-end gap-2 bg-background border border-border rounded-2xl px-4 py-3 shadow-sm focus-within:ring-2 focus-within:ring-ring/30 focus-within:border-ring/50 transition-all">
        <textarea
          ref={textareaRef}
          rows={1}
          placeholder="Ask anything about your data..."
          onKeyDown={handleKeyDown}
          onInput={handleInput}
          disabled={loading}
          className="flex-1 resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none leading-relaxed min-h-[24px] max-h-[160px] disabled:opacity-50"
        />
        <Button
          size="icon-sm"
          onClick={submit}
          disabled={loading}
          className="flex-shrink-0 rounded-xl"
        >
          {loading
            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
            : <SendHorizonal className="h-3.5 w-3.5" />
          }
        </Button>
      </div>
    </div>
  );
}
