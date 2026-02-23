'use client';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  AlertCircle, TrendingUp, TrendingDown, Repeat, ShieldAlert, CreditCard,
  Info, Home, Utensils, Bell, Wallet, ArrowRight, Zap, Clock, Users,
  Bug, Layers, DollarSign, BarChart2, PieChart, Activity, Target,
  CheckCircle2, XCircle, AlertTriangle, FileText, Calendar
} from 'lucide-react';
import {
  BarChart, Bar, ResponsiveContainer, Cell, LineChart, Line,
  PieChart as RechartsPieChart, Pie, Tooltip
} from 'recharts';

const ICON_MAP = {
  'alert-circle': AlertCircle,
  'trending-up': TrendingUp,
  'trending-down': TrendingDown,
  'repeat': Repeat,
  'shield-alert': ShieldAlert,
  'credit-card': CreditCard,
  'info': Info,
  'home': Home,
  'utensils': Utensils,
  'wallet': Wallet,
  'zap': Zap,
  'clock': Clock,
  'users': Users,
  'bug': Bug,
  'layers': Layers,
  'dollar-sign': DollarSign,
  'bar-chart-2': BarChart2,
  'pie-chart': PieChart,
  'activity': Activity,
  'target': Target,
  'check-circle-2': CheckCircle2,
  'x-circle': XCircle,
  'alert-triangle': AlertTriangle,
  'file-text': FileText,
  'calendar': Calendar,
  'default': Bell,
};

const SEVERITY = {
  info: {
    border: 'border-blue-200 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20',
    icon: 'text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/40',
    label: 'text-blue-600 dark:text-blue-400',
    fill: '#3b82f6',
    fill2: '#bfdbfe',
  },
  attention: {
    border: 'border-amber-200 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20',
    icon: 'text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/40',
    label: 'text-amber-600 dark:text-amber-400',
    fill: '#f59e0b',
    fill2: '#fde68a',
  },
  warning: {
    border: 'border-red-200 dark:border-red-800 bg-red-50/40 dark:bg-red-950/20',
    icon: 'text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-900/40',
    label: 'text-red-600 dark:text-red-400',
    fill: '#ef4444',
    fill2: '#fecaca',
  },
};

export function InsightCard({ title, description, severity = 'info', icon = 'default', visualizer, action, variant = 'default' }) {
  const s = SEVERITY[severity] || SEVERITY.info;
  const IconComponent = ICON_MAP[icon] || ICON_MAP['default'];

  return (
    <Card className={cn(
      'border transition-all duration-200 hover:shadow-md',
      variant === 'compact' ? 'py-4' : 'py-5',
      s.border
    )}>
      <CardContent className={cn('flex gap-4', variant === 'compact' ? 'px-4' : 'px-5')}>
        {/* Left: content */}
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className={cn('p-1.5 rounded-md', s.icon)}>
              <IconComponent className="h-3.5 w-3.5" />
            </span>
            <span className={cn('text-[10px] font-semibold uppercase tracking-widest', s.label)}>
              {severity}
            </span>
          </div>
          <div>
            <h3 className="font-semibold text-sm leading-snug text-foreground mb-1">{title}</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
          </div>
          {action && (
            <div className="mt-1">
              <Button variant="link" size="sm" className="h-auto p-0 text-xs font-medium gap-1 text-foreground/70 hover:text-foreground">
                {action.label} <ArrowRight className="h-3 w-3" />
              </Button>
            </div>
          )}
        </div>

        {/* Right: visualizer */}
        {visualizer && (
          <div className="w-24 flex-shrink-0 flex items-center justify-center border-l border-border/20 pl-3">
            {visualizer.type === 'progress-bar' && <MiniProgressBar data={visualizer.data} fill={s.fill} />}
            {visualizer.type === 'bar-chart' && <MiniBar data={visualizer.data} fill={s.fill} fill2={s.fill2} />}
            {visualizer.type === 'donut' && <MiniDonut data={visualizer.data} fill={s.fill} />}
            {visualizer.type === 'line-chart' && <MiniLine data={visualizer.data} fill={s.fill} />}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function MiniProgressBar({ data, fill }) {
  const value = data?.value ?? 0;
  const label = data?.label ?? `${value}%`;
  return (
    <div className="flex flex-col items-center gap-2 w-full">
      <div className="h-20 w-3.5 bg-muted/60 rounded-full overflow-hidden relative">
        <div
          className="absolute bottom-0 w-full rounded-full transition-all duration-700"
          style={{ height: `${Math.min(value, 100)}%`, backgroundColor: fill }}
        />
      </div>
      <span className="text-[9px] font-medium text-muted-foreground text-center">{label}</span>
    </div>
  );
}

function MiniBar({ data, fill, fill2 }) {
  const safe = Array.isArray(data) ? data : [];
  return (
    <ResponsiveContainer width="100%" height={90}>
      <BarChart data={safe} margin={{ top: 4, right: 2, left: 2, bottom: 4 }}>
        <Bar dataKey="value" radius={[3, 3, 0, 0]}>
          {safe.map((_, i) => (
            <Cell key={i} fill={i === safe.length - 1 ? fill : fill2} fillOpacity={i === safe.length - 1 ? 1 : 0.6} />
          ))}
        </Bar>
        <Tooltip
          cursor={false}
          content={({ active, payload }) =>
            active && payload?.length
              ? <div className="bg-popover border border-border text-[10px] px-2 py-1 rounded shadow-md font-medium">{payload[0].value}</div>
              : null
          }
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

function MiniDonut({ data, fill }) {
  const safe = Array.isArray(data) ? data : [{ value: 0 }, { value: 100 }];
  const COLORS = [fill, '#e2e8f0'];
  return (
    <ResponsiveContainer width="100%" height={90}>
      <RechartsPieChart>
        <Pie data={safe} innerRadius={22} outerRadius={36} paddingAngle={2} dataKey="value" stroke="none">
          {safe.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
        </Pie>
        <Tooltip
          content={({ active, payload }) =>
            active && payload?.length
              ? <div className="bg-popover border border-border text-[10px] px-2 py-1 rounded shadow-md">{payload[0].name}: <strong>{payload[0].value}</strong></div>
              : null
          }
        />
      </RechartsPieChart>
    </ResponsiveContainer>
  );
}

function MiniLine({ data, fill }) {
  const safe = Array.isArray(data) ? data : [];
  return (
    <ResponsiveContainer width="100%" height={90}>
      <LineChart data={safe} margin={{ top: 4, right: 4, left: 4, bottom: 4 }}>
        <Line type="monotone" dataKey="value" stroke={fill} strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
