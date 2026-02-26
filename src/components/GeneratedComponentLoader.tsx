'use client';
// GeneratedComponentLoader.jsx
// Fetches a generated component's factory body from /api/component/[id],
// then evaluates it via new Function() with all allowed dependencies injected.

import React, { useState, useEffect } from 'react';
import * as Recharts from 'recharts';
import * as LucideReact from 'lucide-react';

// shadcn UI primitives — injected into generated components
import * as UiCard from '@/components/ui/card';
import * as UiBadge from '@/components/ui/badge';
import * as UiButton from '@/components/ui/button';
import * as UiSeparator from '@/components/ui/separator';
import * as UiProgress from '@/components/ui/progress';
import * as UiTabs from '@/components/ui/tabs';
import * as UiTooltip from '@/components/ui/tooltip';
import * as UiSkeleton from '@/components/ui/skeleton';
import * as UiChart from '@/components/ui/chart';
import { cn } from '@/lib/utils';

// The full dependency map passed into generated components.
// Keys match exactly what the AI would write in an import statement.
const INJECTED_DEPS = {
  'react':                   React,
  'recharts':                Recharts,
  'lucide-react':            LucideReact,
  '@/components/ui/card':      UiCard,
  '@/components/ui/badge':     UiBadge,
  '@/components/ui/button':    UiButton,
  '@/components/ui/separator': UiSeparator,
  '@/components/ui/progress':  UiProgress,
  '@/components/ui/tabs':      UiTabs,
  '@/components/ui/tooltip':   UiTooltip,
  '@/components/ui/skeleton':  UiSkeleton,
  '@/components/ui/chart':     UiChart,
  '@/lib/utils':               { cn },
};

function ComponentSkeleton() {
  return (
    <div className="w-full rounded-lg border border-border bg-muted/20 animate-pulse" style={{ minHeight: 280 }}>
      <div className="p-4 space-y-3">
        <div className="h-4 w-1/3 bg-muted rounded" />
        <div className="h-64 w-full bg-muted/50 rounded" />
      </div>
    </div>
  );
}

function ErrorCard({ message }) {
  return (
    <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      <p className="font-medium">Could not load generated component</p>
      <p className="mt-1 font-mono text-xs opacity-70">{message}</p>
    </div>
  );
}

interface ErrorBoundaryState {
  error: Error | null;
}

class GeneratedComponentErrorBoundary extends React.Component<React.PropsWithChildren, ErrorBoundaryState> {
  constructor(props: React.PropsWithChildren) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }
  render() {
    if (this.state.error) {
      return <ErrorCard message={this.state.error.message} />;
    }
    return this.props.children;
  }
}

function useGeneratedComponent(componentId) {
  const [state, setState] = useState({ status: 'loading', Component: null, error: null });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch(`/api/component/${componentId}`);
        if (!res.ok) {
          const body = await res.text();
          if (res.status === 404) {
            throw new Error('This component is no longer cached. Please re-ask your question to regenerate it.');
          }
          throw new Error(`HTTP ${res.status}: ${body}`);
        }

        const { factoryBody } = await res.json();

        // Evaluate the factory with the full dep map injected as a single argument.
        // The factory uses _require(modName) internally to look up deps by string key.
        // eslint-disable-next-line no-new-func
        const factory = new Function('__deps__', factoryBody);
        const Component = factory(INJECTED_DEPS);

        if (typeof Component !== 'function') {
          throw new Error('Factory did not return a React component function');
        }

        if (!cancelled) setState({ status: 'ready', Component, error: null });
      } catch (err) {
        console.error(`[GeneratedComponentLoader] ${componentId}:`, err);
        if (!cancelled) setState({ status: 'error', Component: null, error: err instanceof Error ? err.message : String(err) });
      }
    }

    load();
    return () => { cancelled = true; };
  }, [componentId]);

  return state;
}

export function GeneratedComponentLoader({ componentId, props = {} }) {
  const { status, Component, error } = useGeneratedComponent(componentId);

  if (status === 'loading') return <ComponentSkeleton />;
  if (status === 'error') return <ErrorCard message={error} />;

  return (
    <GeneratedComponentErrorBoundary>
      <Component {...props} />
    </GeneratedComponentErrorBoundary>
  );
}
