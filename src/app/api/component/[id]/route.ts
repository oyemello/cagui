// app/api/component/[id]/route.js
// Serves a compiled component's factory body as JSON.
// Called by GeneratedComponentLoader which evaluates it via new Function().

import { NextResponse } from 'next/server';
import { getCachedCompiledJs } from '@/lib/component-generator/component-cache';

export async function GET(_req, { params }) {
  const { id } = await params;

  if (!id || !id.startsWith('generated-')) {
    return NextResponse.json({ error: 'Invalid component id' }, { status: 400 });
  }

  const factoryBody = getCachedCompiledJs(id);

  if (!factoryBody) {
    return NextResponse.json({ error: `Component not found: ${id}` }, { status: 404 });
  }

  return NextResponse.json(
    { factoryBody },
    {
      status: 200,
      headers: {
        // no-store: browser must always revalidate — prevents stale factory bodies
        // after DB clears during development. Switch to immutable once pipeline is stable.
        'Cache-Control': 'no-store',
      },
    }
  );
}
