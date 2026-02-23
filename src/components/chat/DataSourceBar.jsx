'use client';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DollarSign, Trello, BookOpen, Upload, X, Check, AlertCircle } from 'lucide-react';
import { useRef } from 'react';

const SOURCE_CONFIG = {
  bank: { label: 'Bank JSON', icon: DollarSign, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800' },
  jira: { label: 'Jira', icon: Trello, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800' },
  confluence: { label: 'Confluence', icon: BookOpen, color: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-50 dark:bg-violet-950/30 border-violet-200 dark:border-violet-800' },
};

export function DataSourceBar({ activeDataSources, onToggleSource, onBankFileLoad, bankLoaded, jiraStatus, confluenceStatus }) {
  const fileRef = useRef(null);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        onBankFileLoad(parsed);
      } catch {
        alert('Invalid JSON file. Please upload a valid bank data JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  const sourceStatus = {
    bank: bankLoaded ? 'connected' : 'disconnected',
    jira: jiraStatus || 'unknown',
    confluence: confluenceStatus || 'unknown',
  };

  return (
    <div className="flex items-center gap-2 px-4 py-2 border-b border-border/50 bg-background/80 backdrop-blur-sm flex-wrap">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mr-1">
        Data Sources
      </span>

      {Object.entries(SOURCE_CONFIG).map(([key, cfg]) => {
        const isActive = activeDataSources.includes(key);
        const status = sourceStatus[key];
        const Icon = cfg.icon;

        return (
          <button
            key={key}
            onClick={() => {
              if (key === 'bank' && !bankLoaded) {
                fileRef.current?.click();
                return;
              }
              onToggleSource(key);
            }}
            className={cn(
              'flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium transition-all',
              isActive
                ? cn(cfg.bg, cfg.color, 'shadow-sm')
                : 'border-border/60 text-muted-foreground hover:border-border hover:text-foreground bg-transparent'
            )}
          >
            <Icon className="h-3 w-3" />
            <span>{cfg.label}</span>
            {isActive && status === 'connected' && <Check className="h-2.5 w-2.5" />}
            {isActive && status === 'error' && <AlertCircle className="h-2.5 w-2.5" />}
          </button>
        );
      })}

      {/* Hidden file input for bank JSON */}
      <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleFileChange} />

      {bankLoaded && (
        <span className="text-[10px] text-muted-foreground ml-1 italic">Bank data loaded</span>
      )}
    </div>
  );
}
