'use client';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

/**
 * ClarifyCard — rendered in the chat when the AI needs more context.
 * Matches the Figma Q&A design: question text, selectable option rows, custom text input.
 *
 * Props:
 *   question   string       — the question to ask
 *   options    string[]     — suggested answers (2–5)
 *   onSubmit   (answer: string) => void  — called when user picks or types an answer
 */
export function ClarifyCard({ question, options = [], onSubmit }) {
  const [selected, setSelected] = useState(null);
  const [custom, setCustom]     = useState('');
  const [submitted, setSubmitted] = useState(false);

  function handleSelect(opt) {
    if (submitted) return;
    setSelected(opt === selected ? null : opt);
    setCustom('');
  }

  function handleSubmit() {
    if (submitted) return;
    const answer = custom.trim() || selected;
    if (!answer) return;
    setSubmitted(true);
    onSubmit(answer);
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-foreground leading-snug">
          {question}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-2.5">
        {/* Selectable options */}
        {options.map((opt) => {
          const isSelected = selected === opt;
          return (
            <button
              key={opt}
              disabled={submitted}
              onClick={() => handleSelect(opt)}
              className={cn(
                'w-full flex items-center justify-between gap-3 px-3 py-2.5',
                'rounded-[10px] border text-sm text-left transition-colors',
                isSelected
                  ? 'border-primary bg-primary/5 text-foreground'
                  : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
                submitted && 'cursor-default opacity-60'
              )}
            >
              <span className="leading-snug">{opt}</span>
              {/* Checkbox */}
              <span className={cn(
                'shrink-0 w-4 h-4 rounded-[4px] border transition-colors flex items-center justify-center',
                isSelected ? 'bg-primary border-primary' : 'bg-background border-input'
              )}>
                {isSelected && (
                  <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                    <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
              </span>
            </button>
          );
        })}

        {/* Custom text area */}
        <Textarea
          disabled={submitted}
          rows={3}
          value={custom}
          onChange={e => { setCustom(e.target.value); setSelected(null); }}
          onKeyDown={handleKeyDown}
          placeholder="Or type your own answer..."
          className="resize-none text-sm"
        />

        {/* Actions */}
        {!submitted ? (
          <div className="flex justify-end">
            <Button
              size="sm"
              disabled={!selected && !custom.trim()}
              onClick={handleSubmit}
            >
              Continue
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground text-right">Answered ✓</p>
        )}
      </CardContent>
    </Card>
  );
}
