'use client';
// UIRenderer.jsx
// Reads a UI spec from the AI and resolves each componentId → real React component via registry.
// Also handles generated-* componentIds by lazy-loading them from /api/component/[id].
// User can toggle between list (feed) and grid (grid-2) layout when there are 2+ components.

import { useState } from 'react';
import { registry } from '../../design-systems/shadcn/registry';
import { cn } from '@/lib/utils';
import { GeneratedComponentLoader } from './GeneratedComponentLoader';
import { LayoutList, LayoutGrid } from 'lucide-react';

const LAYOUT_CLASSES = {
  'single':       'flex flex-col gap-4',
  'feed':         'flex flex-col gap-3',
  'grid-2':       'grid grid-cols-1 sm:grid-cols-2 gap-3',
  'grid-3':       'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3',
  'split-60-40':  'grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-3',
  'split-40-60':  'grid grid-cols-1 lg:grid-cols-[2fr_3fr] gap-3',
};

export function UIRenderer({ spec }) {
  const [userLayout, setUserLayout] = useState(null); // null = use AI's layout

  if (!spec || !spec.components?.length) return null;

  const aiLayout = spec.layout || 'feed';
  const activeLayout = userLayout ?? aiLayout;
  const layoutClass = LAYOUT_CLASSES[activeLayout] || LAYOUT_CLASSES['feed'];

  // Only show toggle when there are 2+ components
  const showToggle = spec.components.filter(c => c.componentId !== '__generation_error__').length >= 2;

  // Current toggle state: are we in grid mode?
  const isGrid = activeLayout === 'grid-2' || activeLayout === 'grid-3';

  function toggleLayout() {
    if (isGrid) {
      setUserLayout('feed');
    } else {
      setUserLayout('grid-2');
    }
  }

  return (
    <div className="w-full mt-3">
      {/* Layout toggle — only shown for multi-component responses */}
      {showToggle && (
        <div className="flex justify-end mb-2">
          <div className="flex items-center gap-0.5 border border-border rounded-md p-0.5">
            <button
              onClick={() => setUserLayout('feed')}
              className={cn(
                'p-1.5 rounded transition-colors',
                !isGrid
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              title="List view"
            >
              <LayoutList className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setUserLayout('grid-2')}
              className={cn(
                'p-1.5 rounded transition-colors',
                isGrid
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              title="Grid view"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className={layoutClass}>
        {spec.components.map((item, i) => {
          // ── Generation error placeholder ───────────────────────────────────
          if (item.componentId === '__generation_error__') {
            return (
              <div key={i} className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                <p className="font-medium">Component generation failed</p>
                <p className="mt-1 font-mono text-xs opacity-70">{item.props?.error}</p>
              </div>
            );
          }

          // ── Generated component — lazy-loaded from /api/component/[id] ────
          if (item.componentId?.startsWith('generated-')) {
            return (
              <GeneratedComponentLoader
                key={i}
                componentId={item.componentId}
                props={item.props || {}}
              />
            );
          }

          // ── Static registry component ──────────────────────────────────────
          const Component = registry[item.componentId];

          if (!Component) {
            return (
              <div key={i} className="text-xs text-muted-foreground border border-dashed border-border rounded-md px-3 py-2">
                Unknown component: <code className="font-mono">{item.componentId}</code>
              </div>
            );
          }

          return <Component key={i} {...(item.props || {})} />;
        })}
      </div>
    </div>
  );
}
