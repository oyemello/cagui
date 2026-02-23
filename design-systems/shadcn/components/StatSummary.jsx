'use client';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import {
  AlertCircle, Wallet, Users, Bug, Zap, Clock, Layers,
  DollarSign, Activity, Target, CheckCircle2, FileText, Calendar, Bell
} from 'lucide-react';

const ICON_MAP = {
  'alert-circle': AlertCircle, 'wallet': Wallet, 'users': Users, 'bug': Bug,
  'zap': Zap, 'clock': Clock, 'layers': Layers, 'dollar-sign': DollarSign,
  'activity': Activity, 'target': Target, 'check-circle-2': CheckCircle2,
  'file-text': FileText, 'calendar': Calendar, 'default': Bell,
};

const DELTA_STYLES = {
  up: 'text-emerald-600 dark:text-emerald-400',
  down: 'text-red-500 dark:text-red-400',
  neutral: 'text-muted-foreground',
};

export function StatSummary({ title, stats = [], variant = 'default' }) {
  const isCompact = variant === 'compact';

  return (
    <Card className="border">
      <CardContent className={cn('p-0')}>
        {title && (
          <div className="px-5 pt-4 pb-2 border-b border-border/50">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{title}</span>
          </div>
        )}
        <div className={cn(
          'grid divide-x divide-border/50',
          stats.length === 2 && 'grid-cols-2',
          stats.length === 3 && 'grid-cols-3',
          stats.length === 4 && 'grid-cols-4',
        )}>
          {stats.map((stat, i) => {
            const IconComponent = stat.icon ? (ICON_MAP[stat.icon] || ICON_MAP['default']) : null;
            const DeltaIcon = stat.deltaDirection === 'up' ? TrendingUp
              : stat.deltaDirection === 'down' ? TrendingDown
              : Minus;

            return (
              <div key={i} className={cn('flex flex-col gap-1', isCompact ? 'px-4 py-3' : 'px-5 py-4')}>
                <div className="flex items-center gap-1.5">
                  {IconComponent && <IconComponent className="h-3 w-3 text-muted-foreground" />}
                  <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide truncate">
                    {stat.label}
                  </span>
                </div>
                <span className={cn('font-bold tabular-nums text-foreground', isCompact ? 'text-lg' : 'text-2xl')}>
                  {stat.value}
                </span>
                {stat.delta && (
                  <div className={cn('flex items-center gap-1 text-[10px] font-medium', DELTA_STYLES[stat.deltaDirection] || DELTA_STYLES.neutral)}>
                    <DeltaIcon className="h-3 w-3" />
                    <span>{stat.delta}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
