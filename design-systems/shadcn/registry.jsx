// design-systems/shadcn/registry.jsx
// Maps componentId strings (used in AI-generated specs) to actual React components.
// This is the ONLY file in the design system that imports React components.
// To swap design systems: create a new folder with its own registry.jsx.

import { InsightCard } from './components/InsightCard';
import { DataTable } from './components/DataTable';
import { StatSummary } from './components/StatSummary';
import { BarChartCard } from './components/BarChartCard';
import { LineChartCard } from './components/LineChartCard';
import { DonutChartCard } from './components/DonutChartCard';
import { SprintBoard } from './components/SprintBoard';
import { ConfluenceSummary } from './components/ConfluenceSummary';

export const registry = {
  'insight-card': InsightCard,
  'data-table': DataTable,
  'stat-summary': StatSummary,
  'bar-chart-card': BarChartCard,
  'line-chart-card': LineChartCard,
  'donut-chart-card': DonutChartCard,
  'sprint-board': SprintBoard,
  'confluence-summary': ConfluenceSummary,
};
