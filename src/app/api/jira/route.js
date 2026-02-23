// /api/jira — proxy endpoint for client-side Jira queries
// Keeps credentials server-side.
import { NextResponse } from 'next/server';
import { getProjects, searchIssues, getSprintIssues } from '@/lib/data-sources/jira';

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');

  try {
    if (action === 'projects') {
      const projects = await getProjects();
      return NextResponse.json({ projects });
    }

    if (action === 'sprint') {
      const projectKey = searchParams.get('project');
      if (!projectKey) return NextResponse.json({ error: 'project param required' }, { status: 400 });
      const result = await getSprintIssues(projectKey);
      return NextResponse.json(result);
    }

    if (action === 'search') {
      const jql = searchParams.get('jql') || 'ORDER BY updated DESC';
      const max = parseInt(searchParams.get('max') || '50');
      const result = await searchIssues(jql, max);
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Jira proxy error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
