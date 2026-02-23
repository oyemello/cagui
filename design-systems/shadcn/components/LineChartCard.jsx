'use client';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from 'recharts';

const CHART_COLORS = [
  'var(--color-chart-1, #f97316)',
  'var(--color-chart-2, #3b82f6)',
  'var(--color-chart-3, #64748b)',
  'var(--color-chart-4, #eab308)',
  'var(--color-chart-5, #a78bfa)',
];

export function LineChartCard({ title, description, data = [], series = [], variant = 'default' }) {
  const isArea = variant === 'area';
  const ChartComponent = isArea ? AreaChart : LineChart;
  const SeriesComponent = isArea ? Area : Line;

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
          <ChartComponent data={data} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border, #e2e8f0)" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--color-muted-foreground, #64748b)' }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 10, fill: 'var(--color-muted-foreground, #64748b)' }} tickLine={false} axisLine={false} />
            <Tooltip content={<CustomTooltip />} />
            {series.length > 1 && <Legend wrapperStyle={{ fontSize: 10, paddingTop: 8 }} />}
            {series.map((s, i) => (
              <SeriesComponent
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label || s.key}
                stroke={s.color || CHART_COLORS[i % CHART_COLORS.length]}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
                {...(isArea ? {
                  fill: s.color || CHART_COLORS[i % CHART_COLORS.length],
                  fillOpacity: 0.08,
                } : {})}
              />
            ))}
          </ChartComponent>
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
        <div key={i} className="flex items-center gap-2 text-muted-foreground">
          <span className="inline-block w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: p.color }} />
          <span>{p.name}:</span>
          <span className="font-semibold text-foreground">{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}</span>
        </div>
      ))}
    </div>
  );
}
