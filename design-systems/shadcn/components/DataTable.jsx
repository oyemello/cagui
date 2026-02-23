'use client';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

const BADGE_VARIANT_MAP = {
  default: 'default',
  secondary: 'secondary',
  destructive: 'destructive',
  outline: 'outline',
};

// Auto-assign badge variants based on common status strings
function autoBadgeVariant(value) {
  const v = String(value).toLowerCase();
  if (['done', 'closed', 'complete', 'completed', 'resolved', 'paid', 'success'].includes(v)) return 'secondary';
  if (['bug', 'error', 'failed', 'blocked', 'critical', 'warning', 'overdue'].includes(v)) return 'destructive';
  if (['in progress', 'in-progress', 'active', 'open', 'pending'].includes(v)) return 'default';
  return 'outline';
}

export function DataTable({ title, description, columns = [], rows = [], maxRows = 20, variant = 'default' }) {
  const displayRows = rows.slice(0, maxRows);
  const isCompact = variant === 'compact';
  const isStriped = variant === 'striped';

  return (
    <Card className="border">
      {(title || description) && (
        <CardHeader className="pb-0">
          {title && <div className="font-semibold text-sm text-foreground">{title}</div>}
          {description && <div className="text-xs text-muted-foreground mt-0.5">{description}</div>}
        </CardHeader>
      )}
      <CardContent className={cn('p-0', (title || description) ? 'pt-3' : 'pt-0')}>
        <ScrollArea className={rows.length > 8 ? 'h-80' : 'h-auto'}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={cn(
                        'font-medium text-muted-foreground whitespace-nowrap',
                        isCompact ? 'px-3 py-1.5' : 'px-4 py-2.5',
                        col.align === 'center' && 'text-center',
                        col.align === 'right' && 'text-right',
                        !col.align && 'text-left'
                      )}
                      style={col.width ? { width: col.width, minWidth: col.width } : {}}
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {displayRows.map((row, rowIdx) => (
                  <tr
                    key={rowIdx}
                    className={cn(
                      'border-b border-border/50 transition-colors',
                      isStriped && rowIdx % 2 === 0 && 'bg-muted/20',
                      'hover:bg-accent/40'
                    )}
                  >
                    {columns.map((col) => {
                      const cellValue = row[col.key];
                      return (
                        <td
                          key={col.key}
                          className={cn(
                            'text-foreground whitespace-nowrap',
                            isCompact ? 'px-3 py-1.5' : 'px-4 py-2.5',
                            col.align === 'center' && 'text-center',
                            col.align === 'right' && 'text-right',
                            !col.align && 'text-left'
                          )}
                        >
                          {col.badge ? (
                            <Badge variant={BADGE_VARIANT_MAP[col.badgeVariant] || autoBadgeVariant(cellValue)} className="text-[10px] font-medium">
                              {cellValue ?? '—'}
                            </Badge>
                          ) : (
                            <span>{cellValue != null ? String(cellValue) : '—'}</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {displayRows.length === 0 && (
                  <tr>
                    <td colSpan={columns.length} className="text-center py-8 text-muted-foreground text-xs">
                      No data to display.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ScrollArea>
        {rows.length > maxRows && (
          <div className="px-4 py-2 border-t border-border/50 text-[10px] text-muted-foreground">
            Showing {maxRows} of {rows.length} rows
          </div>
        )}
      </CardContent>
    </Card>
  );
}
