'use client';
import { cn } from '@/lib/utils';
import { UIRenderer } from '@/components/UIRenderer';
import { Loader2, Bot, User } from 'lucide-react';

export function MessageBubble({ message }) {
  const isUser = message.role === 'user';
  const isLoading = message.loading;

  if (isUser) {
    return (
      <div className="flex justify-end gap-2.5 group">
        <div className="max-w-[70%] flex flex-col items-end gap-1">
          <div className="bg-primary text-primary-foreground px-4 py-2.5 rounded-2xl rounded-tr-sm text-sm leading-relaxed">
            {message.content}
          </div>
        </div>
        <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-0.5">
          <User className="h-3.5 w-3.5 text-primary-foreground" />
        </div>
      </div>
    );
  }

  // Assistant message
  return (
    <div className="flex gap-2.5 group">
      <div className="w-7 h-7 rounded-full bg-muted border border-border flex items-center justify-center flex-shrink-0 mt-0.5">
        <Bot className="h-3.5 w-3.5 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        {isLoading ? (
          <div className="flex items-center gap-2 px-1 py-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Thinking...</span>
          </div>
        ) : (
          <>
            {message.content && (
              <div className="text-sm text-foreground leading-relaxed max-w-[85%]">
                {message.content}
              </div>
            )}
            {message.uiSpec && <UIRenderer spec={message.uiSpec} />}
          </>
        )}
      </div>
    </div>
  );
}
