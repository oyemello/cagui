'use client';
import { cn } from '@/lib/utils';
import { UIRenderer } from '@/components/UIRenderer';
import { ClarifyCard } from '@/components/chat/ClarifyCard';
import { ActionCard } from '@/components/chat/ActionCard';
import { Loader2, Bot, User } from 'lucide-react';

export function MessageBubble({ message, onClarifyAnswer, onApplyActions }) {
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

  // Assistant message — text beside bot icon, clarify card / UIRenderer below
  return (
    <div className="flex flex-col gap-2 group">
      {/* Bot icon + text row */}
      <div className="flex gap-2.5">
        <div className="w-7 h-7 rounded-full bg-muted border border-border flex items-center justify-center flex-shrink-0 mt-0.5">
          <Bot className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          {isLoading ? (
            <div className="flex items-center gap-2 px-1 py-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Thinking...</span>
            </div>
          ) : (
            message.content && (
              <div className="text-sm text-foreground leading-relaxed">
                {message.content}
              </div>
            )
          )}
        </div>
      </div>

      {/* Clarify card — shown when AI needs more context */}
      {!isLoading && message.clarify && (
        <div className="w-full pl-9">
          <ClarifyCard
            question={message.clarify.question}
            options={message.clarify.options || []}
            onSubmit={(answer) => onClarifyAnswer?.(answer)}
          />
        </div>
      )}

      {/* Action card — shown when AI proposes Jira write operations */}
      {!isLoading && message.actions?.length > 0 && (
        <div className="w-full pl-9">
          <ActionCard
            text={message.text}
            actions={message.actions}
            onApply={onApplyActions}
            onDismiss={() => {/* card stays visible, user can ignore */}}
          />
        </div>
      )}

      {/* UI components — full width, not indented under the icon */}
      {!isLoading && message.uiSpec && (
        <div className="w-full">
          <UIRenderer spec={message.uiSpec} />
        </div>
      )}
    </div>
  );
}
