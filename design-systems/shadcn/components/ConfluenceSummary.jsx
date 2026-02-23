'use client';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FileText, ChevronRight, ExternalLink, Clock, User } from 'lucide-react';

export function ConfluenceSummary({ pageTitle, spaceKey, spaceName, summary, lastModified, author, childPages = [], url, variant = 'default' }) {
  const isCompact = variant === 'compact';

  return (
    <Card className="border">
      <CardHeader className={cn('pb-3', isCompact && 'pb-2')}>
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5">
            <FileText className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h3 className={cn('font-semibold text-foreground leading-snug', isCompact ? 'text-sm' : 'text-base')}>
                {pageTitle}
              </h3>
              {url && (
                <a href={url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground flex-shrink-0">
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
            {(spaceKey || spaceName) && (
              <div className="flex items-center gap-1.5 mt-1">
                {spaceKey && <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-mono">{spaceKey}</Badge>}
                {spaceName && <span className="text-xs text-muted-foreground">{spaceName}</span>}
              </div>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-0 flex flex-col gap-4">
        {/* Summary */}
        <p className="text-xs text-muted-foreground leading-relaxed">{summary}</p>

        {/* Metadata */}
        {(lastModified || author) && (
          <div className="flex items-center gap-4 text-[10px] text-muted-foreground border-t border-border/50 pt-3">
            {author && (
              <div className="flex items-center gap-1">
                <User className="h-3 w-3" />
                <span>{author}</span>
              </div>
            )}
            {lastModified && (
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                <span>Updated {lastModified}</span>
              </div>
            )}
          </div>
        )}

        {/* Child pages */}
        {childPages.length > 0 && (
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Child Pages ({childPages.length})
            </span>
            {childPages.slice(0, 8).map((page, i) => (
              <div key={i} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground group">
                <ChevronRight className="h-3 w-3 flex-shrink-0" />
                {page.url ? (
                  <a href={page.url} target="_blank" rel="noopener noreferrer" className="truncate hover:underline">
                    {page.title}
                  </a>
                ) : (
                  <span className="truncate">{page.title}</span>
                )}
              </div>
            ))}
            {childPages.length > 8 && (
              <span className="text-[10px] text-muted-foreground pl-4">+{childPages.length - 8} more</span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
