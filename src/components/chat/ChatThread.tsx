'use client';
import { useEffect, useRef } from 'react';
import { MessageBubble } from './MessageBubble';

export function ChatThread({ messages, onClarifyAnswer, onApplyActions }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-6">
        <div className="w-12 h-12 rounded-2xl bg-muted border border-border flex items-center justify-center">
          <span className="text-2xl">✦</span>
        </div>
        <div>
          <h2 className="font-semibold text-foreground text-base">Context-Aware UI</h2>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs leading-relaxed">
            Connect a data source above, then ask anything. The right component for your data will appear inline.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto py-6">
      <div className="max-w-4xl mx-auto px-4 flex flex-col gap-5">
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} onClarifyAnswer={onClarifyAnswer} onApplyActions={onApplyActions} />
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
