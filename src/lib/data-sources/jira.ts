// lib/data-sources/jira.js
// Server-side Jira REST API client — mellodoes.atlassian.net / project TES
// Uses the current Atlassian API: /rest/api/3/search/jql (POST) and Agile v1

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

// Search issues with JQL — uses /rest/api/3/search/jql (POST, Atlassian v3)
// This endpoint uses cursor-based pagination (nextPageToken), not startAt.
// IMPORTANT: Do NOT wrap project keys in quotes inside JQL — use bare identifiers.
export async function searchIssues(jql = 'ORDER BY updated DESC', maxResults = 500) {
  const PAGE_SIZE = 100;
  const fields = ['summary', 'status', 'priority', 'assignee', 'issuetype',
                  'customfield_10016', 'created', 'updated', 'labels'];

  async function fetchPage(nextPageToken) {
    const body: Record<string, unknown> = { jql, maxResults: PAGE_SIZE, fields };
    if (nextPageToken) body.nextPageToken = nextPageToken;
    const r = await fetch(`${BASE}/rest/api/3/search/jql`, {
      method: 'POST',
      headers: authHeader(),
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      const err = await r.text();
      throw new Error(`Jira search failed: ${r.status} — ${err}`);
    }
    return r.json();
  }

  // Fetch pages sequentially following nextPageToken cursor
  let allIssues = [];
  let nextPageToken = null;

  do {
    const data = await fetchPage(nextPageToken);
    const issues = data.issues || [];
    allIssues = allIssues.concat(issues);
    nextPageToken = data.isLast ? null : (data.nextPageToken || null);
  } while (nextPageToken && allIssues.length < maxResults);

  return {
    total: allIssues.length,   // new endpoint has no total count — use fetched
    fetched: allIssues.length,
    issues: allIssues.map(normalizeIssue),
  };
}

// Get issues in the active sprint for a project — fetches all pages
export async function getSprintIssues(projectKey = 'TES') {
  const jql = `project = ${projectKey} AND sprint in openSprints() ORDER BY priority ASC, status ASC`;
  return searchIssues(jql, 500);
}

// Get all issues for a project (backlog + sprint) — fetches all pages
export async function getAllProjectIssues(projectKey = 'TES') {
  const jql = `project = ${projectKey} ORDER BY created ASC`;
  return searchIssues(jql, 500);
}

// Get issues filtered by date range (created within window) — for historical/comparison queries
export async function getIssuesByDateRange(projectKey = 'TES', from, to, maxResults = 200) {
  const jql = `project = ${projectKey} AND created >= "${from}" AND created <= "${to}" ORDER BY created ASC`;
  return searchIssues(jql, maxResults);
}

// Get sprint details from the Agile API
export async function getActiveSprint(boardId = 2) {
  const res = await fetch(`${BASE}/rest/agile/1.0/board/${boardId}/sprint?state=active`, {
    headers: authHeader(),
  });
  if (!res.ok) throw new Error(`Sprint fetch failed: ${res.status}`);
  const data = await res.json();
  return data.values?.[0] || null;
}

// Get all closed sprints for a board (historical)
export async function getClosedSprints(boardId = 2) {
  const res = await fetch(`${BASE}/rest/agile/1.0/board/${boardId}/sprint?state=closed&maxResults=100`, {
    headers: authHeader(),
  });
  if (!res.ok) throw new Error(`Closed sprints fetch failed: ${res.status}`);
  const data = await res.json();
  return data.values || [];
}

// Get issues for a specific named sprint (closed/historical)
export async function getSprintIssuesByName(sprintName, projectKey = 'TES') {
  const jql = `project = "${projectKey}" AND sprint = "${sprintName}" ORDER BY priority ASC`;
  return searchIssues(jql, 100);
}

// Get a summary of closed sprints grouped by PI name prefix (e.g. "24.1", "25.3")
// Returns lightweight data: sprint name, dates, issue counts, story point totals
export async function getHistoricalSprintSummaries(boardId = 2, projectKey = 'TES') {
  const closed = await getClosedSprints(boardId);
  if (!closed.length) return [];

  // For each sprint, fetch issue stats via JQL
  const summaries = await Promise.all(
    closed.map(async (sprint) => {
      try {
        const sprintName = sprint.name.replace(/"/g, '\\"');
        const jql = `project = ${projectKey} AND sprint = "${sprintName}"`;
        const res = await fetch(`${BASE}/rest/api/3/search/jql`, {
          method: 'POST',
          headers: authHeader(),
          body: JSON.stringify({ jql, maxResults: 100, fields: ['summary', 'status', 'priority', 'issuetype', 'customfield_10016', 'labels'] }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        const issues = (data.issues || []).map(normalizeIssue);

        // Tally story points and team member workload from assignee field
        const teamPoints = {};
        const teamIssues = {};
        let totalPoints = 0;
        const byType = {};
        const byPriority = {};

        issues.forEach(i => {
          const pts = i.storyPoints || 0;
          totalPoints += pts;
          byType[i.issueType] = (byType[i.issueType] || 0) + 1;
          byPriority[i.priority] = (byPriority[i.priority] || 0) + 1;
          // Tally by assignee (real Jira user)
          if (i.assignee && i.assignee !== 'Unassigned') {
            teamPoints[i.assignee] = (teamPoints[i.assignee] || 0) + pts;
            teamIssues[i.assignee] = (teamIssues[i.assignee] || 0) + 1;
          }
        });

        // Derive PI from sprint name (e.g. "24.1 Sprint 3" → "24.1")
        const piMatch = sprint.name.match(/^(\d{2}\.\d)/);
        const pi = piMatch ? piMatch[1] : 'unknown';

        return {
          sprintId: sprint.id,
          sprintName: sprint.name,
          pi,
          startDate: sprint.startDate?.slice(0, 10),
          endDate: sprint.endDate?.slice(0, 10),
          issueCount: issues.length,
          totalStoryPoints: totalPoints,
          byType,
          byPriority,
          teamPoints,
          teamIssues,
        };
      } catch {
        return null;
      }
    })
  );

  return summaries.filter(Boolean);
}

function normalizeIssue(issue) {
  const labels = issue.fields.labels || [];
  return {
    key: issue.key,
    summary: issue.fields.summary,
    status: issue.fields.status?.name,
    statusCategory: issue.fields.status?.statusCategory?.name,
    priority: issue.fields.priority?.name,
    assignee: issue.fields.assignee?.displayName || 'Unassigned',
    assigneeAccountId: issue.fields.assignee?.accountId || null,
    issueType: issue.fields.issuetype?.name,
    storyPoints: issue.fields.customfield_10016 || null,
    created: issue.fields.created?.slice(0, 10),
    updated: issue.fields.updated?.slice(0, 10),
    labels,
  };
}

// ─── Write operations ────────────────────────────────────────────────────────

// Reassign an issue to a different user by their Atlassian accountId
export async function updateIssueAssignee(issueKey, accountId) {
  const res = await fetch(`${BASE}/rest/api/3/issue/${issueKey}`, {
    method: 'PUT',
    headers: authHeader(),
    body: JSON.stringify({ fields: { assignee: { accountId } } }),
  });
  // Jira returns 204 No Content on success
  if (res.status !== 204) {
    const err = await res.text();
    throw new Error(`Assignee update failed for ${issueKey}: ${res.status} — ${err}`);
  }
  return { success: true, issueKey };
}

// Transition an issue to a new status using a transitionId
export async function transitionIssue(issueKey, transitionId) {
  const res = await fetch(`${BASE}/rest/api/3/issue/${issueKey}/transitions`, {
    method: 'POST',
    headers: authHeader(),
    body: JSON.stringify({ transition: { id: transitionId } }),
  });
  if (res.status !== 204) {
    const err = await res.text();
    throw new Error(`Transition failed for ${issueKey}: ${res.status} — ${err}`);
  }
  return { success: true, issueKey };
}

// Get available transitions for an issue (to resolve a status name → transitionId)
export async function getAvailableTransitions(issueKey) {
  const res = await fetch(`${BASE}/rest/api/3/issue/${issueKey}/transitions`, {
    headers: authHeader(),
  });
  if (!res.ok) throw new Error(`Failed to get transitions for ${issueKey}: ${res.status}`);
  const data = await res.json();
  return data.transitions || [];
}

// Fallback: find a user's accountId by searching their display name
// Used when the target user has no issues in the current sprint context
export async function searchUserByDisplayName(displayName) {
  const encoded = encodeURIComponent(displayName);
  const res = await fetch(`${BASE}/rest/api/3/user/search?query=${encoded}`, {
    headers: authHeader(),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data[0]?.accountId || null;
}

// Build context object for AI prompt injection
export function buildJiraContext(projects, issueResult, sprint = null) {
  return {
    source: 'jira',
    projects: projects?.slice(0, 10) || [],
    sprint: sprint ? { name: sprint.name, state: sprint.state, endDate: sprint.endDate } : null,
    totalIssues: issueResult?.total || 0,   // real Jira total
    fetchedIssues: issueResult?.fetched || issueResult?.issues?.length || 0,
    issues: issueResult?.issues || [],
  };
}

export function formatJiraContextForPrompt(jiraContext) {
  if (!jiraContext) return '';
  const { projects, sprint, issues } = jiraContext;

  const sprintLine = sprint
    ? `Active sprint: ${sprint.name} (ends ${sprint.endDate?.slice(0, 10)})`
    : 'No active sprint';

  // ── Server-side aggregation ──────────────────────────────────────────────
  // All counts and sums are computed here on the server from the full issue
  // list. The AI receives pre-computed accurate numbers — it must use these
  // directly in chart props and never re-derive or estimate them.

  const byStatus: Record<string, number> = {};
  const byType: Record<string, number> = {};
  const byPriority: Record<string, number> = {};
  // assignee → { displayName, accountId, issueCount, storyPoints }
  interface AssigneeStats { displayName: string; accountId: string | null; issueCount: number; storyPoints: number }
  const byAssignee: Record<string, AssigneeStats> = {};

  for (const i of issues) {
    byStatus[i.status || 'Unknown'] = (byStatus[i.status || 'Unknown'] || 0) + 1;
    byType[i.issueType || 'Unknown'] = (byType[i.issueType || 'Unknown'] || 0) + 1;
    byPriority[i.priority || 'None'] = (byPriority[i.priority || 'None'] || 0) + 1;

    const key = i.assignee || 'Unassigned';
    if (!byAssignee[key]) {
      byAssignee[key] = {
        displayName: key,
        accountId: i.assigneeAccountId || null,
        issueCount: 0,
        storyPoints: 0,
      };
    }
    byAssignee[key].issueCount += 1;
    byAssignee[key].storyPoints += i.storyPoints || 0;
  }

  const totalPoints = Object.values(byAssignee).reduce((s, a) => s + a.storyPoints, 0);
  // Use fetched count for aggregation (summaries are computed from fetched issues).
  // If Jira total differs, note it — but percentages must match the data we have.
  const fetchedIssues = issues.length;
  const jiraTotal = jiraContext.totalIssues;
  const totalIssues = fetchedIssues; // percentages are over what we actually have

  // Format assignee table with percentages pre-computed
  const assigneeRows = Object.values(byAssignee)
    .sort((a, b) => b.issueCount - a.issueCount)
    .map(a => {
      const issuePct = totalIssues > 0 ? ((a.issueCount / totalIssues) * 100).toFixed(1) : '0.0';
      const ptsPct   = totalPoints > 0 ? ((a.storyPoints / totalPoints) * 100).toFixed(1) : '0.0';
      return `  ${a.displayName} (accountId:${a.accountId || 'none'}): ${a.issueCount} issues (${issuePct}%) | ${a.storyPoints}pts (${ptsPct}%)`;
    })
    .join('\n');

  const statusRows  = Object.entries(byStatus).map(([s, n]) => `  ${s}: ${n}`).join('\n');
  const typeRows    = Object.entries(byType).map(([t, n]) => `  ${t}: ${n}`).join('\n');
  const priorityRows = Object.entries(byPriority).map(([p, n]) => `  ${p}: ${n}`).join('\n');

  // Raw issue list — included for board/detail queries and action accountId lookup
  // For analytics queries, use the pre-computed summaries above, not this list.
  const rawList = issues.map(i =>
    `  [${i.key}] ${i.summary} | ${i.status} | ${i.priority || '—'} | ${i.issueType} | ${i.assignee} (accountId:${i.assigneeAccountId || 'none'})${i.storyPoints ? ` | ${i.storyPoints}pts` : ''}`
  ).join('\n');

  const coverageNote = fetchedIssues < jiraTotal
    ? ` (fetched ${fetchedIssues} of ${jiraTotal} — summaries below reflect fetched issues only)`
    : '';

  return `## Jira Data (Live — PI 26.1, 2026)
Projects: ${projects.map(p => `${p.key} (${p.name})`).join(', ')}
${sprintLine}
Total issues: ${fetchedIssues}${coverageNote} | Total story points: ${totalPoints}

IMPORTANT: Use the pre-computed summaries below directly in chart props.
Do NOT re-count or re-derive from the raw issue list — the summaries are authoritative.

### By Status
${statusRows}

### By Issue Type
${typeRows}

### By Priority
${priorityRows}

### By Assignee (use these exact numbers for workload charts)
${assigneeRows}

### Raw Issue List (use for sprint board, issue details, and action accountId lookup only)
${rawList}`;
}
