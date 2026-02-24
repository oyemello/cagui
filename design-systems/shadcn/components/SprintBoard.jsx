'use client';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
const PRIORITY_STYLES = {
  highest: 'text-red-600 dark:text-red-400',
  high: 'text-amber-600 dark:text-amber-400',
  medium: 'text-blue-600 dark:text-blue-400',
  low: 'text-slate-500 dark:text-slate-400',
  lowest: 'text-slate-400 dark:text-slate-500',
};

const PRIORITY_DOT = {
  highest: 'bg-red-500',
  high: 'bg-amber-500',
  medium: 'bg-blue-500',
  low: 'bg-slate-400',
  lowest: 'bg-slate-300',
};

const ISSUE_TYPE_BADGE = {
  Bug: 'destructive',
  Story: 'default',
  Task: 'secondary',
  Epic: 'outline',
  Subtask: 'secondary',
};

// Normalize an issue that may arrive as a string "[TES-1] Summary text"
// or as a proper object { key, summary, priority, issueType, assignee, storyPoints }
function normalizeIssue(issue) {
  if (typeof issue === 'string') {
    const match = issue.match(/^\[?([A-Z]+-\d+)\]?\s*(.+)$/);
    return {
      key: match?.[1] ?? '—',
      summary: match?.[2] ?? issue,
      priority: null,
      issueType: null,
      assignee: null,
      storyPoints: null,
    };
  }
  return issue;
}

export function SprintBoard({ title, columns = [], variant = 'default' }) {
  const isCompact = variant === 'compact';

  return (
    <div className="w-full">
      {title && (
        <div className="mb-3 font-semibold text-sm text-foreground">{title}</div>
      )}
      <div
        className="grid gap-3"
        style={{ gridTemplateColumns: `repeat(${Math.min(columns.length, 6)}, minmax(0, 1fr))` }}
      >
        {columns.map((col, colIdx) => (
          <div key={col.id ?? col.label ?? colIdx} className="flex flex-col gap-2">
            {/* Column header */}
            <div className="flex items-center justify-between px-2 py-1.5 rounded-md bg-muted/60">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {col.label}
              </span>
              <span className="text-[10px] font-bold text-muted-foreground bg-background rounded px-1.5 py-0.5 border border-border/50">
                {col.issues?.length ?? 0}
              </span>
            </div>

            {/* Issue cards */}
            <div>
              <div className="flex flex-col gap-1.5">
                {(col.issues || []).map((raw, i) => {
                  const issue = normalizeIssue(raw);
                  return (
                  <Card key={issue.key ?? i} className={cn('border shadow-none', isCompact ? 'py-2' : 'py-3')}>
                    <CardContent className={cn('p-0', isCompact ? 'px-2.5' : 'px-3')}>
                      <div className="flex flex-col gap-1">
                        {/* Key + type */}
                        <div className="flex items-center gap-1.5 justify-between">
                          <span className="text-[10px] font-mono text-muted-foreground">{issue.key}</span>
                          {issue.issueType && (
                            <Badge variant={ISSUE_TYPE_BADGE[issue.issueType] || 'outline'} className="text-[9px] px-1 py-0 h-4">
                              {issue.issueType}
                            </Badge>
                          )}
                        </div>

                        {/* Summary */}
                        <p className={cn('text-foreground leading-snug', isCompact ? 'text-[10px]' : 'text-xs')}>
                          {issue.summary}
                        </p>

                        {/* Meta row */}
                        <div className="flex items-center gap-2 mt-0.5">
                          {issue.priority && (
                            <div className="flex items-center gap-1">
                              <span className={cn('w-1.5 h-1.5 rounded-full', PRIORITY_DOT[issue.priority?.toLowerCase()] || 'bg-slate-400')} />
                              <span className="text-[9px] text-muted-foreground capitalize">{issue.priority}</span>
                            </div>
                          )}
                          {issue.storyPoints != null && (
                            <span className="text-[9px] text-muted-foreground ml-auto">{issue.storyPoints} pts</span>
                          )}
                        </div>

                        {issue.assignee && (
                          <div className="text-[9px] text-muted-foreground truncate">{issue.assignee}</div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                  );
                })}
                {(!col.issues || col.issues.length === 0) && (
                  <div className="text-[10px] text-muted-foreground text-center py-4 border border-dashed border-border/50 rounded-md">
                    Empty
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
