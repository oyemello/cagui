'use client';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, LabelList
} from 'recharts';

const CHART_COLORS = [
  'var(--color-chart-1, #f97316)',
  'var(--color-chart-2, #3b82f6)',
  'var(--color-chart-3, #64748b)',
  'var(--color-chart-4, #eab308)',
  'var(--color-chart-5, #a78bfa)',
];

export function BarChartCard({ title, description, data = [], xAxisLabel, yAxisLabel, orientation = 'vertical' }) {
  const isHorizontal = orientation === 'horizontal';

  return (
    <Card className="border">
      {(title || description) && (
        <CardHeader className="pb-2">
          {title && <div className="font-semibold text-sm text-foreground">{title}</div>}
          {description && <div className="text-xs text-muted-foreground mt-0.5">{description}</div>}
        </CardHeader>
      )}
      <CardContent className="pb-4">
        <ResponsiveContainer width="100%" height={260}>
          {isHorizontal ? (
            <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border, #e2e8f0)" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: 'var(--color-muted-foreground, #64748b)' }} tickLine={false} axisLine={false} label={xAxisLabel ? { value: xAxisLabel, position: 'insideBottom', offset: -2, fontSize: 10 } : undefined} />
              <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 10, fill: 'var(--color-muted-foreground, #64748b)' }} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--color-accent, #f1f5f9)', opacity: 0.5 }} />
              <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={28}>
                {data.map((entry, i) => (
                  <Cell key={i} fill={entry.color || CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          ) : (
            <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border, #e2e8f0)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--color-muted-foreground, #64748b)' }} tickLine={false} axisLine={false} label={xAxisLabel ? { value: xAxisLabel, position: 'insideBottom', offset: -2, fontSize: 10 } : undefined} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--color-muted-foreground, #64748b)' }} tickLine={false} axisLine={false} label={yAxisLabel ? { value: yAxisLabel, angle: -90, position: 'insideLeft', fontSize: 10 } : undefined} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--color-accent, #f1f5f9)', opacity: 0.5 }} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={48}>
                {data.map((entry, i) => (
                  <Cell key={i} fill={entry.color || CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded-md shadow-md px-3 py-2 text-xs">
      {label && <div className="font-medium text-foreground mb-1">{label}</div>}
      {payload.map((p, i) => (
        <div key={i} className="text-muted-foreground">
          {p.name !== 'value' && <span>{p.name}: </span>}
          <span className="font-semibold text-foreground">{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}</span>
        </div>
      ))}
    </div>
  );
}
