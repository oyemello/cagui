'use client';
// UIRenderer.jsx
// Reads a UI spec from the AI and resolves each componentId → real React component via registry.
// This component knows nothing about design tokens or component internals.
// Swap design systems by swapping the registry import.

import { registry } from '../../design-systems/shadcn/registry';
import { cn } from '@/lib/utils';

const LAYOUT_CLASSES = {
  'single':       'flex flex-col gap-4',
  'feed':         'flex flex-col gap-3',
  'grid-2':       'grid grid-cols-1 sm:grid-cols-2 gap-3',
  'grid-3':       'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3',
  'split-60-40':  'grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-3',
  'split-40-60':  'grid grid-cols-1 lg:grid-cols-[2fr_3fr] gap-3',
};

export function UIRenderer({ spec }) {
  if (!spec || !spec.components?.length) return null;

  const layoutClass = LAYOUT_CLASSES[spec.layout] || LAYOUT_CLASSES['feed'];

  return (
    <div className={cn('w-full mt-3', layoutClass)}>
      {spec.components.map((item, i) => {
        const Component = registry[item.componentId];

        if (!Component) {
          // Unknown component — show a graceful fallback in dev
          return (
            <div key={i} className="text-xs text-muted-foreground border border-dashed border-border rounded-md px-3 py-2">
              Unknown component: <code className="font-mono">{item.componentId}</code>
            </div>
          );
        }

        return <Component key={i} {...(item.props || {})} />;
      })}
    </div>
  );
}
