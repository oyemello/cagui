// /api/jira — credential-safe proxy for client-side Jira queries
import { NextResponse } from 'next/server';
import { getProjects, searchIssues, getSprintIssues, getAllProjectIssues, getActiveSprint } from '@/lib/data-sources/jira';

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');

  try {
    if (action === 'projects') {
      const projects = await getProjects();
      return NextResponse.json({ projects });
    }

    if (action === 'sprint') {
      const projectKey = searchParams.get('project') || 'TES';
      const result = await getSprintIssues(projectKey);
      return NextResponse.json(result);
    }

    if (action === 'all') {
      const projectKey = searchParams.get('project') || 'TES';
      const result = await getAllProjectIssues(projectKey);
      return NextResponse.json(result);
    }

    if (action === 'active-sprint') {
      const boardId = parseInt(searchParams.get('board') || '2');
      const sprint = await getActiveSprint(boardId);
      return NextResponse.json({ sprint });
    }

    if (action === 'search') {
      const jql = searchParams.get('jql') || 'project = TES ORDER BY updated DESC';
      const max = parseInt(searchParams.get('max') || '50');
      const result = await searchIssues(jql, max);
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: 'Invalid action. Use: projects | sprint | all | active-sprint | search' }, { status: 400 });
  } catch (error) {
    console.error('Jira proxy error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
