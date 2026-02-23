// lib/data-sources/jira.js
// Server-side Jira REST API client.
// All calls are proxied through /api/jira to keep credentials server-side.

const BASE = process.env.JIRA_BASE_URL;
const EMAIL = process.env.JIRA_USER_EMAIL;
const TOKEN = process.env.JIRA_API_TOKEN;

function authHeader() {
  const creds = Buffer.from(`${EMAIL}:${TOKEN}`).toString('base64');
  return { 'Authorization': `Basic ${creds}`, 'Content-Type': 'application/json' };
}

// Fetch all accessible Jira projects
export async function getProjects() {
  const res = await fetch(`${BASE}/rest/api/3/project`, { headers: authHeader() });
  if (!res.ok) throw new Error(`Jira projects fetch failed: ${res.status}`);
  const data = await res.json();
  return data.map(p => ({ id: p.id, key: p.key, name: p.name, type: p.projectTypeKey }));
}

// Search issues with JQL
export async function searchIssues(jql = '', maxResults = 50) {
  const body = {
    jql,
    maxResults,
    fields: ['summary', 'status', 'priority', 'assignee', 'issuetype', 'story_points', 'customfield_10016', 'created', 'updated', 'labels', 'components'],
  };
  const res = await fetch(`${BASE}/rest/api/3/search`, {
    method: 'POST',
    headers: authHeader(),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Jira search failed: ${res.status}`);
  const data = await res.json();

  return {
    total: data.total,
    issues: (data.issues || []).map(normalizeIssue),
  };
}

// Get active sprint issues for a board
export async function getSprintIssues(projectKey) {
  const jql = `project = "${projectKey}" AND sprint in openSprints() ORDER BY priority ASC`;
  return searchIssues(jql, 100);
}

// Get recent issues across all projects
export async function getRecentIssues(maxResults = 30) {
  const jql = `ORDER BY updated DESC`;
  return searchIssues(jql, maxResults);
}

function normalizeIssue(issue) {
  return {
    key: issue.key,
    summary: issue.fields.summary,
    status: issue.fields.status?.name,
    statusCategory: issue.fields.status?.statusCategory?.name,
    priority: issue.fields.priority?.name,
    assignee: issue.fields.assignee?.displayName || 'Unassigned',
    issueType: issue.fields.issuetype?.name,
    storyPoints: issue.fields.customfield_10016 || issue.fields.story_points || null,
    created: issue.fields.created?.slice(0, 10),
    updated: issue.fields.updated?.slice(0, 10),
    labels: issue.fields.labels || [],
  };
}

// Build context object for AI prompt injection
export function buildJiraContext(projects, issueResult) {
  return {
    source: 'jira',
    projects: projects?.slice(0, 10) || [],
    totalIssues: issueResult?.total || 0,
    issues: issueResult?.issues || [],
  };
}

export function formatJiraContextForPrompt(jiraContext) {
  if (!jiraContext) return '';
  const { projects, totalIssues, issues } = jiraContext;
  const statusGroups = {};
  issues.forEach(i => {
    const s = i.statusCategory || i.status || 'Unknown';
    if (!statusGroups[s]) statusGroups[s] = [];
    statusGroups[s].push(i);
  });

  return `## Jira Data
Projects: ${projects.map(p => `${p.key} (${p.name})`).join(', ')}
Total issues fetched: ${issues.length} (of ${totalIssues} total)
By status: ${Object.entries(statusGroups).map(([s, arr]) => `${s}: ${arr.length}`).join(', ')}
Issues:
${issues.slice(0, 40).map(i =>
  `  [${i.key}] ${i.summary} | ${i.status} | ${i.priority || 'No priority'} | ${i.issueType} | ${i.assignee}`
).join('\n')}`;
}
