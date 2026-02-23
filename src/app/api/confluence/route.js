// /api/confluence — proxy endpoint for client-side Confluence queries
import { NextResponse } from 'next/server';
import { getSpaces, searchPages, getPagesInSpace, getPage } from '@/lib/data-sources/confluence';

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');

  try {
    if (action === 'spaces') {
      const spaces = await getSpaces();
      return NextResponse.json({ spaces });
    }

    if (action === 'search') {
      const query = searchParams.get('q') || '';
      const limit = parseInt(searchParams.get('limit') || '10');
      const pages = await searchPages(query, limit);
      return NextResponse.json({ pages });
    }

    if (action === 'space-pages') {
      const spaceKey = searchParams.get('space');
      if (!spaceKey) return NextResponse.json({ error: 'space param required' }, { status: 400 });
      const pages = await getPagesInSpace(spaceKey);
      return NextResponse.json({ pages });
    }

    if (action === 'page') {
      const pageId = searchParams.get('id');
      if (!pageId) return NextResponse.json({ error: 'id param required' }, { status: 400 });
      const page = await getPage(pageId);
      return NextResponse.json({ page });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Confluence proxy error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
