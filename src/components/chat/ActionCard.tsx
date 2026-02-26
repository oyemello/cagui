'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  ArrowRight,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertTriangle,
} from 'lucide-react';

/**
 * ActionCard — shows proposed Jira changes and lets the user confirm or dismiss.
 *
 * Props:
 *   text      string         — AI's brief explanation
 *   actions   ActionItem[]   — proposed changes
 *   onApply   (actions, setResults) => void  — called on confirm
 *   onDismiss () => void     — called on dismiss (hides the card)
 */
export function ActionCard({ text, actions = [], onApply, onDismiss }) {
  const [state, setState] = useState('idle'); // 'idle' | 'applying' | 'done'
  const [results, setResults] = useState(null);

  async function handleApply() {
    setState('applying');
    await onApply(actions, (data) => {
      setResults(data);
      setState('done');
    });
  }

  // ── Done: show results ───────────────────────────────────────────────────
  if (state === 'done') {
    const allOk = results?.failureCount === 0;
    return (
      <Card className="shadow-none w-full">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            {allOk
              ? <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              : <XCircle className="h-4 w-4 text-destructive shrink-0" />}
            <CardTitle className="text-sm font-medium">
              {allOk
                ? `${results.successCount} change${results.successCount !== 1 ? 's' : ''} applied`
                : `${results.successCount} succeeded · ${results.failureCount} failed`}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {(results?.results || []).map((r, i) => (
            <div key={i} className="flex items-start gap-2 text-xs">
              {r.success
                ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 mt-0.5 shrink-0" />
                : <XCircle className="h-3.5 w-3.5 text-destructive mt-0.5 shrink-0" />}
              <span className={r.success ? 'text-foreground' : 'text-destructive'}>
                {r.message}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  // ── Applying: spinner ────────────────────────────────────────────────────
  if (state === 'applying') {
    return (
      <Card className="shadow-none w-full">
        <CardContent className="flex items-center gap-3 py-5">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            Applying {actions.length} change{actions.length !== 1 ? 's' : ''} in Jira…
          </span>
        </CardContent>
      </Card>
    );
  }

  // ── Idle: show proposed changes ──────────────────────────────────────────
  const hasNullAccountId = actions.some(
    a => a.type === 'reassign' && !a.accountId
  );

  return (
    <Card className="shadow-none w-full border-amber-200 dark:border-amber-900/60">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
          <CardTitle className="text-sm font-medium">Proposed Jira Changes</CardTitle>
        </div>
        {text && (
          <CardDescription className="text-xs mt-0.5 leading-relaxed">
            {text}
          </CardDescription>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-2.5">
        {/* Action rows */}
        {actions.map((action, i) => (
          <ActionRow key={i} action={action} />
        ))}

        {/* Warning if any accountId is missing */}
        {hasNullAccountId && (
          <p className="text-[11px] text-amber-600 dark:text-amber-400 leading-snug">
            Some actions are missing an accountId — the server will attempt to look them up automatically.
          </p>
        )}

        {/* Buttons */}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" size="sm" onClick={onDismiss}>
            Dismiss
          </Button>
          <Button size="sm" onClick={handleApply}>
            Apply {actions.length} change{actions.length !== 1 ? 's' : ''}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Individual action row ────────────────────────────────────────────────────

function ActionRow({ action }) {
  if (action.type === 'reassign') {
    return (
      <div className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2.5 bg-muted/30">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="font-mono text-[10px] px-1.5">
            {action.issueKey}
          </Badge>
          <span className="text-xs font-medium">Reassign</span>
          {!action.accountId && (
            <Badge variant="secondary" className="text-[10px]">
              accountId will be looked up
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span>{action.fromAssignee}</span>
          <ArrowRight className="h-3 w-3 shrink-0" />
          <span className="text-foreground font-medium">{action.toAssignee}</span>
        </div>

        {action.reason && (
          <p className="text-[11px] text-muted-foreground leading-snug">{action.reason}</p>
        )}
      </div>
    );
  }

  if (action.type === 'transition') {
    return (
      <div className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2.5 bg-muted/30">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-[10px] px-1.5">
            {action.issueKey}
          </Badge>
          <span className="text-xs font-medium">Move Status</span>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span>{action.fromStatus}</span>
          <ArrowRight className="h-3 w-3 shrink-0" />
          <span className="text-foreground font-medium">{action.toStatus}</span>
        </div>

        {action.reason && (
          <p className="text-[11px] text-muted-foreground leading-snug">{action.reason}</p>
        )}
      </div>
    );
  }

  return null;
}
