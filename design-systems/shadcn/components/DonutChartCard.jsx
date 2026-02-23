'use client';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const CHART_COLORS = ['#f97316', '#3b82f6', '#10b981', '#eab308', '#a78bfa', '#ec4899', '#14b8a6', '#6366f1'];

export function DonutChartCard({ title, description, data = [], variant = 'donut', showLegend = true }) {
  const isDonut = variant !== 'pie';
  const total = data.reduce((sum, d) => sum + (d.value || 0), 0);

  return (
    <Card className="border">
      {(title || description) && (
        <CardHeader className="pb-2">
          {title && <div className="font-semibold text-sm text-foreground">{title}</div>}
          {description && <div className="text-xs text-muted-foreground mt-0.5">{description}</div>}
        </CardHeader>
      )}
      <CardContent className="pb-4">
        <div className={cn('flex items-center', showLegend ? 'gap-4' : 'justify-center')}>
          <div className="relative flex-shrink-0" style={{ width: 200, height: 200 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={isDonut ? 55 : 0}
                  outerRadius={80}
                  paddingAngle={isDonut ? 2 : 0}
                  dataKey="value"
                  stroke="none"
                >
                  {data.map((entry, i) => (
                    <Cell key={i} fill={entry.color || CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip total={total} />} />
              </PieChart>
            </ResponsiveContainer>
            {isDonut && total > 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-lg font-bold text-foreground">{total.toLocaleString()}</span>
                <span className="text-[10px] text-muted-foreground">Total</span>
              </div>
            )}
          </div>

          {showLegend && (
            <div className="flex flex-col gap-1.5 min-w-0 flex-1">
              {data.map((entry, i) => {
                const pct = total > 0 ? ((entry.value / total) * 100).toFixed(1) : 0;
                return (
                  <div key={i} className="flex items-center gap-2 text-xs min-w-0">
                    <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: entry.color || CHART_COLORS[i % CHART_COLORS.length] }} />
                    <span className="text-muted-foreground truncate flex-1">{entry.name}</span>
                    <span className="font-medium text-foreground flex-shrink-0">{pct}%</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function CustomTooltip({ active, payload, total }) {
  if (!active || !payload?.length) return null;
  const entry = payload[0];
  const pct = total > 0 ? ((entry.value / total) * 100).toFixed(1) : 0;
  return (
    <div className="bg-popover border border-border rounded-md shadow-md px-3 py-2 text-xs">
      <div className="font-medium text-foreground">{entry.name}</div>
      <div className="text-muted-foreground">{entry.value.toLocaleString()} · {pct}%</div>
    </div>
  );
}
