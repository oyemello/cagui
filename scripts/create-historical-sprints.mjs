// scripts/create-historical-sprints.mjs
// Creates all 2024 & 2025 historical sprints + issues in Jira.
// Run: node scripts/create-historical-sprints.mjs

const EMAIL = 'mail.marshdmello@gmail.com';
const TOKEN = process.env.JIRA_API_TOKEN || ''; // Removed token for security
const BASE = 'https://mellodoes.atlassian.net';
const BOARD_ID = 2;
const PROJECT_KEY = 'TES';
const creds = Buffer.from(`${EMAIL}:${TOKEN}`).toString('base64');
const headers = { 'Authorization': `Basic ${creds}`, 'Content-Type': 'application/json' };

const ISSUE_TYPE_IDS = { Task: '10009', Story: '10008', Bug: '10011' };
const PRIORITY_IDS = { Highest: '1', High: '2', Medium: '3', Low: '4', Lowest: '5' };

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function jiraPost(path, body) {
  const r = await fetch(`${BASE}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!r.ok) { const t = await r.text(); throw new Error(`POST ${path} → ${r.status}: ${t.slice(0, 300)}`); }
  return r.json();
}

async function createSprint(name, startDate, endDate) {
  const d = await jiraPost('/rest/agile/1.0/sprint', { name, originBoardId: BOARD_ID, startDate, endDate });
  return d.id;
}

async function createIssue(summary, issueTypeName, priorityName, storyPoints, memberName, sprintId) {
  const body = {
    fields: {
      project: { key: PROJECT_KEY },
      summary,
      issuetype: { id: ISSUE_TYPE_IDS[issueTypeName] || ISSUE_TYPE_IDS.Task },
      priority: { id: PRIORITY_IDS[priorityName] || PRIORITY_IDS.Medium },
      labels: [`team_${memberName}`, `pi_sprint_${sprintId}`],
      ...(storyPoints ? { customfield_10016: storyPoints } : {}),
    }
  };
  const d = await jiraPost('/rest/api/3/issue', body);
  return d.key;
}

async function moveIssuesToSprint(sprintId, issueKeys) {
  await jiraPost(`/rest/agile/1.0/sprint/${sprintId}/issue`, { issues: issueKeys });
}

async function setSprintState(sprintId, state, startDate, endDate) {
  const body = { state };
  if (startDate) body.startDate = startDate;
  if (endDate) body.endDate = endDate;
  const r = await fetch(`${BASE}/rest/agile/1.0/sprint/${sprintId}`, {
    method: 'POST', headers, body: JSON.stringify(body)
  });
  // don't throw — state transitions can have constraints
  return r.json().catch(() => { });
}

// ─── Sprint definitions ────────────────────────────────────────────────────

const SPRINT_PLAN = [
  // ── 2024 PI 24.1 ──
  {
    name: '24.1 Sprint 1', start: '2024-01-08', end: '2024-01-19', issues: [
      { s: 'Set up CI/CD pipeline for staging', t: 'Task', p: 'High', sp: 5, m: 'Carlos' },
      { s: 'User onboarding flow — step 1 redesign', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix session timeout on idle', t: 'Bug', p: 'Highest', sp: 3, m: 'Bob' },
      { s: 'API rate limiting — phase 1', t: 'Story', p: 'Medium', sp: 5, m: 'Carlos' },
      { s: 'Dark mode token audit', t: 'Task', p: 'Low', sp: 3, m: 'Dana' },
      { s: 'Search results — skeleton loading states', t: 'Story', p: 'Medium', sp: 4, m: 'Eva' },
    ]
  },
  {
    name: '24.1 Sprint 2', start: '2024-01-22', end: '2024-02-02', issues: [
      { s: 'User onboarding flow — steps 2 and 3', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Notification centre — read/unread state', t: 'Story', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'Fix CSV export truncates merchant names', t: 'Bug', p: 'Low', sp: 2, m: 'Carlos' },
      { s: 'Dashboard widget grid — drag to reorder', t: 'Story', p: 'Medium', sp: 8, m: 'Bob' },
      { s: 'Performance: lazy-load chart data', t: 'Task', p: 'High', sp: 5, m: 'Carlos' },
      { s: 'Fix broken pagination on mobile', t: 'Bug', p: 'High', sp: 3, m: 'Eva' },
      { s: 'Password reset email template update', t: 'Task', p: 'Low', sp: 3, m: 'Dana' },
    ]
  },
  {
    name: '24.1 Sprint 3', start: '2024-02-05', end: '2024-02-16', issues: [
      { s: 'Audit log — export to PDF', t: 'Story', p: 'Medium', sp: 5, m: 'Alice' },
      { s: 'Login page — SSO banner', t: 'Story', p: 'High', sp: 3, m: 'Bob' },
      { s: 'Fix transaction sync fails silently on timeout', t: 'Bug', p: 'Highest', sp: 5, m: 'Carlos' },
      { s: 'Analytics: funnel drop-off chart', t: 'Story', p: 'Medium', sp: 8, m: 'Dana' },
      { s: 'Update Node.js to v20 LTS', t: 'Task', p: 'Medium', sp: 3, m: 'Carlos' },
      { s: 'Fix tooltip overflow in sidebar', t: 'Bug', p: 'Low', sp: 2, m: 'Eva' },
      { s: 'User profile — avatar upload', t: 'Story', p: 'Low', sp: 3, m: 'Alice' },
    ]
  },
  {
    name: '24.1 Sprint 4', start: '2024-02-19', end: '2024-03-01', issues: [
      { s: 'Billing page — invoice history table', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'API v2 transactions pagination', t: 'Story', p: 'High', sp: 5, m: 'Carlos' },
      { s: 'Fix race condition on parallel API calls', t: 'Bug', p: 'Highest', sp: 5, m: 'Bob' },
      { s: 'Refactor auth middleware', t: 'Task', p: 'Medium', sp: 8, m: 'Eva' },
      { s: 'Onboarding email sequence — 3-email drip', t: 'Story', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'Settings page — timezone selector', t: 'Story', p: 'Low', sp: 3, m: 'Alice' },
      { s: 'Upgrade Tailwind to v4', t: 'Task', p: 'Medium', sp: 4, m: 'Carlos' },
    ]
  },
  {
    name: '24.1 Sprint 5 (IP)', start: '2024-03-04', end: '2024-03-29', issues: [
      { s: 'PI 24.1 retrospective action items', t: 'Task', p: 'Medium', sp: 2, m: 'Dana' },
      { s: 'Fix chart tooltip z-index on modal', t: 'Bug', p: 'Medium', sp: 2, m: 'Alice' },
      { s: 'Harden error boundaries across app', t: 'Task', p: 'High', sp: 5, m: 'Carlos' },
      { s: 'PI 24.2 planning prep — backlog grooming', t: 'Task', p: 'Medium', sp: 3, m: 'Bob' },
      { s: 'Accessibility audit — WCAG 2.1 AA gaps', t: 'Story', p: 'High', sp: 8, m: 'Eva' },
    ]
  },
  // ── 2024 PI 24.2 ──
  {
    name: '24.2 Sprint 1', start: '2024-04-01', end: '2024-04-12', issues: [
      { s: 'Real-time notifications via WebSocket', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Multi-currency display support', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Fix incorrect balance rounding for EUR', t: 'Bug', p: 'Highest', sp: 3, m: 'Carlos' },
      { s: 'Team member invite flow', t: 'Story', p: 'High', sp: 5, m: 'Bob' },
      { s: 'Write E2E tests for checkout flow', t: 'Task', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'Fix scroll jank on dashboard on iOS', t: 'Bug', p: 'Medium', sp: 2, m: 'Eva' },
    ]
  },
  {
    name: '24.2 Sprint 2', start: '2024-04-15', end: '2024-04-26', issues: [
      { s: 'Role-based access control — admin role', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Spend analytics — category pie chart', t: 'Story', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'Fix mobile keyboard pushing layout', t: 'Bug', p: 'High', sp: 3, m: 'Bob' },
      { s: 'Scheduled reports — weekly digest email', t: 'Story', p: 'Medium', sp: 8, m: 'Eva' },
      { s: 'Increase API timeout from 10s to 30s', t: 'Task', p: 'Medium', sp: 2, m: 'Carlos' },
      { s: 'Search: add filters by date range', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix empty state flickers on first load', t: 'Bug', p: 'Low', sp: 2, m: 'Dana' },
    ]
  },
  {
    name: '24.2 Sprint 3', start: '2024-04-29', end: '2024-05-10', issues: [
      { s: 'Two-factor authentication — TOTP', t: 'Story', p: 'Highest', sp: 13, m: 'Alice' },
      { s: 'Fix 2FA bypass on password reset', t: 'Bug', p: 'Highest', sp: 5, m: 'Carlos' },
      { s: 'Bulk export — zip of multiple CSVs', t: 'Story', p: 'Medium', sp: 8, m: 'Bob' },
      { s: 'i18n Spanish locale strings', t: 'Task', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'Fix XSS in comment input field', t: 'Bug', p: 'Highest', sp: 2, m: 'Eva' },
    ]
  },
  {
    name: '24.2 Sprint 4', start: '2024-05-13', end: '2024-05-24', issues: [
      { s: 'Two-factor authentication — backup codes', t: 'Story', p: 'High', sp: 5, m: 'Alice' },
      { s: 'Bulk export — zip delivery continued', t: 'Story', p: 'Medium', sp: 5, m: 'Bob' },
      { s: 'Dashboard: My activity widget', t: 'Story', p: 'Low', sp: 5, m: 'Dana' },
      { s: 'API: webhook signature verification', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Fix webhook retries not honouring backoff', t: 'Bug', p: 'High', sp: 3, m: 'Carlos' },
      { s: 'Load test: simulate 500 concurrent users', t: 'Task', p: 'Medium', sp: 8, m: 'Eva' },
      { s: 'i18n French locale strings', t: 'Task', p: 'Medium', sp: 5, m: 'Dana' },
    ]
  },
  {
    name: '24.2 Sprint 5 (IP)', start: '2024-05-27', end: '2024-06-21', issues: [
      { s: 'PI 24.2 retrospective action items', t: 'Task', p: 'Medium', sp: 2, m: 'Bob' },
      { s: 'Fix intermittent 504 on report generation', t: 'Bug', p: 'High', sp: 5, m: 'Carlos' },
      { s: 'Security pen-test remediation', t: 'Task', p: 'Highest', sp: 8, m: 'Alice' },
      { s: 'PI 24.3 planning — feature refinement', t: 'Task', p: 'Medium', sp: 3, m: 'Eva' },
    ]
  },
  // ── 2024 PI 24.3 ──
  {
    name: '24.3 Sprint 1', start: '2024-07-01', end: '2024-07-12', issues: [
      { s: 'Mobile app: React Native scaffold', t: 'Story', p: 'Highest', sp: 13, m: 'Bob' },
      { s: 'Mobile app: authentication screens', t: 'Story', p: 'High', sp: 8, m: 'Bob' },
      { s: 'Fix Android back button exits app unexpectedly', t: 'Bug', p: 'High', sp: 3, m: 'Eva' },
      { s: 'Data warehouse: BigQuery pipeline', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Write dbt models for transaction rollups', t: 'Task', p: 'Medium', sp: 5, m: 'Carlos' },
      { s: 'Fix slow query on transactions table N+1', t: 'Bug', p: 'High', sp: 3, m: 'Alice' },
    ]
  },
  {
    name: '24.3 Sprint 2', start: '2024-07-15', end: '2024-07-26', issues: [
      { s: 'Mobile app: home dashboard', t: 'Story', p: 'High', sp: 8, m: 'Bob' },
      { s: 'Mobile app: transaction list and detail', t: 'Story', p: 'High', sp: 8, m: 'Bob' },
      { s: 'Push notifications: transaction alerts', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix push token refresh breaks on logout', t: 'Bug', p: 'Highest', sp: 3, m: 'Eva' },
      { s: 'Migrate Redis cache to cluster mode', t: 'Task', p: 'Medium', sp: 8, m: 'Carlos' },
      { s: 'Fix cache stampede on cold start', t: 'Bug', p: 'High', sp: 3, m: 'Carlos' },
      { s: 'Admin: user impersonation mode', t: 'Story', p: 'Medium', sp: 5, m: 'Dana' },
    ]
  },
  {
    name: '24.3 Sprint 3', start: '2024-07-29', end: '2024-08-09', issues: [
      { s: 'Mobile app: send money flow', t: 'Story', p: 'Highest', sp: 13, m: 'Bob' },
      { s: 'Mobile: biometric authentication', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix biometric flow crashes on Pixel 6', t: 'Bug', p: 'Highest', sp: 3, m: 'Eva' },
      { s: 'Reporting: custom date range picker', t: 'Story', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'Write integration tests for BigQuery pipeline', t: 'Task', p: 'Medium', sp: 5, m: 'Carlos' },
      { s: 'Fix date picker ignores user timezone', t: 'Bug', p: 'High', sp: 3, m: 'Dana' },
    ]
  },
  {
    name: '24.3 Sprint 4', start: '2024-08-12', end: '2024-08-23', issues: [
      { s: 'Mobile: biometric auth — continued', t: 'Story', p: 'High', sp: 5, m: 'Alice' },
      { s: 'Mobile: settings and account screens', t: 'Story', p: 'Medium', sp: 5, m: 'Bob' },
      { s: 'AI assistant — MVP prompt design', t: 'Story', p: 'High', sp: 13, m: 'Alice' },
      { s: 'AI assistant — OpenAI integration', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Fix AI response truncated at 2048 tokens', t: 'Bug', p: 'High', sp: 2, m: 'Carlos' },
      { s: 'Load test: mobile API under 1000 concurrent users', t: 'Task', p: 'Medium', sp: 5, m: 'Eva' },
      { s: 'Fix German decimal separator breaks number parser', t: 'Bug', p: 'Medium', sp: 3, m: 'Dana' },
    ]
  },
  {
    name: '24.3 Sprint 5 (IP)', start: '2024-08-26', end: '2024-09-20', issues: [
      { s: 'PI 24.3 retrospective action items', t: 'Task', p: 'Medium', sp: 2, m: 'Dana' },
      { s: 'Mobile app: App Store and Play Store submission prep', t: 'Task', p: 'High', sp: 5, m: 'Bob' },
      { s: 'Fix App Store screenshot dimensions wrong', t: 'Bug', p: 'Medium', sp: 2, m: 'Eva' },
      { s: 'Security review: AI prompt injection hardening', t: 'Task', p: 'High', sp: 8, m: 'Alice' },
      { s: 'PI 24.4 planning — backlog refinement', t: 'Task', p: 'Medium', sp: 5, m: 'Carlos' },
    ]
  },
  // ── 2024 PI 24.4 ──
  {
    name: '24.4 Sprint 1', start: '2024-09-23', end: '2024-10-04', issues: [
      { s: 'CAGUI: generative UI components phase 1', t: 'Story', p: 'Highest', sp: 13, m: 'Alice' },
      { s: 'CAGUI: Jira data source connector', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Fix AI context window overflow on large boards', t: 'Bug', p: 'High', sp: 3, m: 'Alice' },
      { s: 'Design system: manifest-driven component registry', t: 'Story', p: 'High', sp: 8, m: 'Dana' },
      { s: 'Write AI prompt unit tests', t: 'Task', p: 'Medium', sp: 5, m: 'Bob' },
      { s: 'Fix design token mismatch between manifest and CSS', t: 'Bug', p: 'Medium', sp: 2, m: 'Eva' },
      { s: 'CAGUI: sprint-board component', t: 'Story', p: 'High', sp: 5, m: 'Dana' },
    ]
  },
  {
    name: '24.4 Sprint 2', start: '2024-10-07', end: '2024-10-18', issues: [
      { s: 'CAGUI: Confluence data source connector', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'CAGUI: data-table component with badge support', t: 'Story', p: 'High', sp: 5, m: 'Dana' },
      { s: 'CAGUI: insight-card component with visualizers', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix Confluence API pagination skips last page', t: 'Bug', p: 'High', sp: 3, m: 'Carlos' },
      { s: 'Performance: reduce AI response latency by 40 percent', t: 'Task', p: 'High', sp: 8, m: 'Bob' },
      { s: 'Fix component registry misses unknown IDs silently', t: 'Bug', p: 'Medium', sp: 2, m: 'Eva' },
      { s: 'CAGUI: bar chart line chart and donut components', t: 'Story', p: 'Medium', sp: 8, m: 'Alice' },
    ]
  },
  {
    name: '24.4 Sprint 3', start: '2024-10-21', end: '2024-11-01', issues: [
      { s: 'CAGUI: layout engine grid split and feed modes', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'CAGUI: multi-turn conversation context', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Fix conversation history truncated after 10 turns', t: 'Bug', p: 'High', sp: 3, m: 'Bob' },
      { s: 'CAGUI: confluence-summary component', t: 'Story', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'QA: CAGUI full regression pass', t: 'Task', p: 'High', sp: 8, m: 'Eva' },
      { s: 'Fix mobile layout breaks with grid-3', t: 'Bug', p: 'Medium', sp: 2, m: 'Dana' },
      { s: 'CAGUI: dark mode support', t: 'Story', p: 'Low', sp: 5, m: 'Bob' },
    ]
  },
  {
    name: '24.4 Sprint 4', start: '2024-11-04', end: '2024-11-15', issues: [
      { s: 'CAGUI: production hardening and monitoring', t: 'Task', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'AI: historical sprint data integration', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix prompt injection vulnerability in user input', t: 'Bug', p: 'Highest', sp: 5, m: 'Alice' },
      { s: 'CAGUI: year-over-year comparison queries', t: 'Story', p: 'High', sp: 8, m: 'Eva' },
      { s: 'Fix UI flicker on component hot-swap', t: 'Bug', p: 'Medium', sp: 2, m: 'Dana' },
      { s: 'Write docs: CAGUI component manifest guide', t: 'Task', p: 'Medium', sp: 5, m: 'Bob' },
    ]
  },
  {
    name: '24.4 Sprint 5 (IP)', start: '2024-11-18', end: '2024-12-20', issues: [
      { s: 'PI 24.4 retrospective action items', t: 'Task', p: 'Medium', sp: 2, m: 'Bob' },
      { s: 'CAGUI: production launch', t: 'Story', p: 'Highest', sp: 5, m: 'Alice' },
      { s: 'Fix prod env variables missing on deploy', t: 'Bug', p: 'Highest', sp: 2, m: 'Carlos' },
      { s: 'Post-launch monitoring 48h on-call rotation', t: 'Task', p: 'High', sp: 5, m: 'Carlos' },
      { s: 'PI 25.1 planning — PI objectives', t: 'Task', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'Fix CAGUI scrollbars visible on Windows', t: 'Bug', p: 'Low', sp: 2, m: 'Eva' },
      { s: 'Year-end dependency audit 2024', t: 'Task', p: 'Medium', sp: 3, m: 'Bob' },
    ]
  },
  // ── 2025 PI 25.1 ──
  {
    name: '25.1 Sprint 1', start: '2025-01-06', end: '2025-01-17', issues: [
      { s: 'CAGUI: bank data source connector', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'CAGUI: real-time streaming responses', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix streaming cuts off at 4096 chars', t: 'Bug', p: 'High', sp: 3, m: 'Alice' },
      { s: 'Upgrade to GPT-4o from GPT-4', t: 'Task', p: 'High', sp: 5, m: 'Carlos' },
      { s: 'Fix GPT-4o returns markdown inside JSON response', t: 'Bug', p: 'High', sp: 2, m: 'Eva' },
      { s: 'CAGUI: component prop validation layer', t: 'Story', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'CAGUI: loading skeleton for AI responses', t: 'Story', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'Fix skeleton flickers when response is fast', t: 'Bug', p: 'Low', sp: 2, m: 'Bob' },
      { s: 'DevEx: hot reload for design system changes', t: 'Task', p: 'Medium', sp: 3, m: 'Bob' },
    ]
  },
  {
    name: '25.1 Sprint 2', start: '2025-01-20', end: '2025-01-31', issues: [
      { s: 'CAGUI: multi-component layout orchestration', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'CAGUI: smart component selection heuristics', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix AI picks wrong component for single metrics', t: 'Bug', p: 'Medium', sp: 2, m: 'Eva' },
      { s: 'Mobile: CAGUI responsive layout pass', t: 'Story', p: 'High', sp: 8, m: 'Bob' },
      { s: 'CAGUI: composition rules in manifest', t: 'Task', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'Fix grid-3 renders 2 cols on iPad', t: 'Bug', p: 'Medium', sp: 3, m: 'Bob' },
      { s: 'CAGUI: conversation memory last 10 turns', t: 'Story', p: 'High', sp: 5, m: 'Alice' },
      { s: 'E2E tests: CAGUI core flows', t: 'Task', p: 'Medium', sp: 8, m: 'Carlos' },
    ]
  },
  {
    name: '25.1 Sprint 3', start: '2025-02-03', end: '2025-02-14', issues: [
      { s: 'CAGUI: design system swap mechanism', t: 'Story', p: 'High', sp: 13, m: 'Dana' },
      { s: 'CAGUI: token system documentation', t: 'Task', p: 'Medium', sp: 3, m: 'Eva' },
      { s: 'Fix design system swap breaks chart colors', t: 'Bug', p: 'High', sp: 3, m: 'Dana' },
      { s: 'CAGUI: action buttons on insight-card', t: 'Story', p: 'Medium', sp: 5, m: 'Alice' },
      { s: 'Performance: reduce TTFB by 200ms', t: 'Task', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Fix TTFB spikes on cold lambda', t: 'Bug', p: 'High', sp: 3, m: 'Carlos' },
      { s: 'Fix insight-card severity colors wrong in Safari', t: 'Bug', p: 'Medium', sp: 2, m: 'Bob' },
      { s: 'CAGUI: analytics dashboard for AI usage', t: 'Story', p: 'Medium', sp: 8, m: 'Carlos' },
    ]
  },
  {
    name: '25.1 Sprint 4', start: '2025-02-17', end: '2025-02-28', issues: [
      { s: 'CAGUI: sprint velocity trend chart', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'CAGUI: year-over-year PI comparison view', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'AI: structured output enforcement', t: 'Task', p: 'High', sp: 5, m: 'Carlos' },
      { s: 'Fix AI occasionally returns malformed JSON', t: 'Bug', p: 'High', sp: 3, m: 'Carlos' },
      { s: 'CAGUI: empty state illustrations', t: 'Story', p: 'Low', sp: 5, m: 'Eva' },
      { s: 'Fix empty state shows during loading spinner', t: 'Bug', p: 'Medium', sp: 2, m: 'Dana' },
      { s: 'CAGUI: keyboard navigation support', t: 'Task', p: 'Medium', sp: 5, m: 'Bob' },
      { s: 'Upgrade Next.js to v15', t: 'Task', p: 'Medium', sp: 5, m: 'Bob' },
      { s: 'CAGUI: print and export to PDF', t: 'Story', p: 'Low', sp: 8, m: 'Eva' },
    ]
  },
  {
    name: '25.1 Sprint 5 (IP)', start: '2025-03-03', end: '2025-03-28', issues: [
      { s: 'PI 25.1 retrospective action items', t: 'Task', p: 'Medium', sp: 2, m: 'Bob' },
      { s: 'Fix sprint comparison ignores IP sprint', t: 'Bug', p: 'Medium', sp: 3, m: 'Alice' },
      { s: 'Accessibility: screen reader testing pass', t: 'Task', p: 'High', sp: 5, m: 'Dana' },
      { s: 'Fix keyboard focus lost after modal close', t: 'Bug', p: 'High', sp: 2, m: 'Eva' },
      { s: 'PI 25.2 planning — features and objectives', t: 'Task', p: 'Medium', sp: 5, m: 'Carlos' },
      { s: 'Fix PDF export cuts off last row of table', t: 'Bug', p: 'Medium', sp: 2, m: 'Alice' },
      { s: 'Dependency audit Q1 2025', t: 'Task', p: 'Low', sp: 3, m: 'Bob' },
    ]
  },
  // ── 2025 PI 25.2 ──
  {
    name: '25.2 Sprint 1', start: '2025-03-31', end: '2025-04-11', issues: [
      { s: 'CAGUI: plugin architecture for custom components', t: 'Story', p: 'High', sp: 13, m: 'Alice' },
      { s: 'CAGUI: plugin SDK documentation', t: 'Task', p: 'Medium', sp: 5, m: 'Bob' },
      { s: 'Fix plugin components not tree-shaken in bundle', t: 'Bug', p: 'Medium', sp: 3, m: 'Carlos' },
      { s: 'CAGUI: Slack data source connector', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'CAGUI: GitHub data source connector', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix GitHub token refresh on 401', t: 'Bug', p: 'High', sp: 2, m: 'Eva' },
      { s: 'CAGUI: multi-workspace support', t: 'Story', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'Performance: bundle size under 200KB', t: 'Task', p: 'Medium', sp: 5, m: 'Bob' },
    ]
  },
  {
    name: '25.2 Sprint 2', start: '2025-04-14', end: '2025-04-25', issues: [
      { s: 'Fix CAGUI table column labels missing headers', t: 'Bug', p: 'High', sp: 3, m: 'Dana' },
      { s: 'CAGUI: scrollbar removal global CSS fix', t: 'Task', p: 'Low', sp: 2, m: 'Eva' },
      { s: 'AI: function calling for data actions', t: 'Story', p: 'High', sp: 13, m: 'Alice' },
      { s: 'CAGUI: drag-to-resize panel layout', t: 'Story', p: 'Medium', sp: 8, m: 'Bob' },
      { s: 'Fix resize handle invisible in dark mode', t: 'Bug', p: 'Medium', sp: 2, m: 'Bob' },
      { s: 'CAGUI: saved query library', t: 'Story', p: 'Medium', sp: 8, m: 'Carlos' },
      { s: 'CAGUI: share a response as permalink', t: 'Story', p: 'Low', sp: 8, m: 'Dana' },
      { s: 'Upgrade OpenAI SDK to v5', t: 'Task', p: 'Medium', sp: 3, m: 'Carlos' },
    ]
  },
  {
    name: '25.2 Sprint 3', start: '2025-04-28', end: '2025-05-09', issues: [
      { s: 'CAGUI: prompt template library', t: 'Story', p: 'Medium', sp: 5, m: 'Alice' },
      { s: 'CAGUI: inline data editing on data-table', t: 'Story', p: 'High', sp: 13, m: 'Dana' },
      { s: 'Fix inline edit tab escapes to wrong cell', t: 'Bug', p: 'High', sp: 3, m: 'Dana' },
      { s: 'CAGUI: AI response caching layer', t: 'Task', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Fix cache key collision on similar queries', t: 'Bug', p: 'High', sp: 3, m: 'Carlos' },
      { s: 'CAGUI: user preference persistence', t: 'Story', p: 'Medium', sp: 5, m: 'Bob' },
      { s: 'Fix preferences reset on browser clear', t: 'Bug', p: 'Medium', sp: 2, m: 'Eva' },
      { s: 'Fix Slack connector drops messages over 4000 chars', t: 'Bug', p: 'High', sp: 2, m: 'Carlos' },
    ]
  },
  {
    name: '25.2 Sprint 4', start: '2025-05-12', end: '2025-05-23', issues: [
      { s: 'CAGUI: inline data editing continued', t: 'Story', p: 'High', sp: 8, m: 'Dana' },
      { s: 'CAGUI: export response to Notion', t: 'Story', p: 'Medium', sp: 8, m: 'Alice' },
      { s: 'Fix Notion export loses table formatting', t: 'Bug', p: 'Medium', sp: 3, m: 'Alice' },
      { s: 'CAGUI: advanced chart tooltips', t: 'Story', p: 'Medium', sp: 5, m: 'Bob' },
      { s: 'Fix chart tooltip clips on right viewport edge', t: 'Bug', p: 'Medium', sp: 2, m: 'Bob' },
      { s: 'CAGUI: MCP server integration scaffold', t: 'Story', p: 'High', sp: 13, m: 'Carlos' },
      { s: 'Load test: 2000 concurrent AI queries', t: 'Task', p: 'Medium', sp: 5, m: 'Eva' },
      { s: 'CAGUI: usage cost tracking per workspace', t: 'Story', p: 'Medium', sp: 5, m: 'Alice' },
    ]
  },
  {
    name: '25.2 Sprint 5 (IP)', start: '2025-05-26', end: '2025-06-20', issues: [
      { s: 'PI 25.2 retrospective action items', t: 'Task', p: 'Medium', sp: 2, m: 'Bob' },
      { s: 'CAGUI: MCP server core tools implementation', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Fix MCP handshake timeout on slow networks', t: 'Bug', p: 'High', sp: 3, m: 'Carlos' },
      { s: 'Security audit: plugin sandbox isolation', t: 'Task', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix sandbox escape via prototype pollution', t: 'Bug', p: 'Highest', sp: 5, m: 'Eva' },
      { s: 'PI 25.3 planning — features and objectives', t: 'Task', p: 'Medium', sp: 5, m: 'Dana' },
    ]
  },
  // ── 2025 PI 25.3 ──
  {
    name: '25.3 Sprint 1', start: '2025-06-23', end: '2025-07-04', issues: [
      { s: 'CAGUI: Claude AI model option alongside GPT-4o', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'CAGUI: model selector dropdown in UI', t: 'Story', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'Fix Claude returns different JSON schema than GPT-4o', t: 'Bug', p: 'High', sp: 3, m: 'Alice' },
      { s: 'CAGUI: agent mode for multi-step queries', t: 'Story', p: 'High', sp: 13, m: 'Alice' },
      { s: 'Fix agent loop exceeds max turns silently', t: 'Bug', p: 'High', sp: 3, m: 'Carlos' },
      { s: 'CAGUI: MCP server published to npm registry', t: 'Task', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Write docs: MCP server integration guide', t: 'Task', p: 'Medium', sp: 5, m: 'Bob' },
      { s: 'CAGUI: insight-card dismissal persistence', t: 'Story', p: 'Low', sp: 3, m: 'Eva' },
    ]
  },
  {
    name: '25.3 Sprint 2', start: '2025-07-07', end: '2025-07-18', issues: [
      { s: 'CAGUI: agent mode tool use — read Jira and write comments', t: 'Story', p: 'High', sp: 13, m: 'Alice' },
      { s: 'CAGUI: agent step-by-step progress UI', t: 'Story', p: 'High', sp: 8, m: 'Dana' },
      { s: 'Fix progress UI skips steps on fast responses', t: 'Bug', p: 'Medium', sp: 2, m: 'Eva' },
      { s: 'CAGUI: custom branding and white-label mode', t: 'Story', p: 'Medium', sp: 8, m: 'Bob' },
      { s: 'CAGUI: enterprise SSO with SAML', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Fix SAML assertion parsing fails on Azure AD', t: 'Bug', p: 'Highest', sp: 3, m: 'Carlos' },
      { s: 'Load test: agent mode under 500 concurrent sessions', t: 'Task', p: 'Medium', sp: 5, m: 'Eva' },
      { s: 'CAGUI: embed mode for iframe usage', t: 'Story', p: 'Medium', sp: 5, m: 'Bob' },
    ]
  },
  {
    name: '25.3 Sprint 3', start: '2025-07-21', end: '2025-08-01', issues: [
      { s: 'CAGUI: structured data export to JSON and CSV', t: 'Story', p: 'Medium', sp: 5, m: 'Bob' },
      { s: 'CAGUI: AI-generated alt text for charts', t: 'Story', p: 'Medium', sp: 5, m: 'Alice' },
      { s: 'Accessibility: CAGUI full WCAG 2.2 audit', t: 'Task', p: 'High', sp: 8, m: 'Dana' },
      { s: 'Fix chart components have no ARIA labels', t: 'Bug', p: 'High', sp: 2, m: 'Dana' },
      { s: 'Fix sprint board columns not keyboard navigable', t: 'Bug', p: 'High', sp: 3, m: 'Eva' },
      { s: 'Fix color contrast fails on muted-foreground text', t: 'Bug', p: 'Medium', sp: 2, m: 'Dana' },
      { s: 'Write accessibility test suite for CAGUI components', t: 'Task', p: 'High', sp: 8, m: 'Bob' },
      { s: 'CAGUI: AI-powered onboarding tour', t: 'Story', p: 'Low', sp: 5, m: 'Carlos' },
      { s: 'CAGUI: webhook triggers on query complete', t: 'Story', p: 'Medium', sp: 8, m: 'Carlos' },
      { s: 'Fix webhook fires twice on retry', t: 'Bug', p: 'High', sp: 3, m: 'Carlos' },
    ]
  },
  {
    name: '25.3 Sprint 4', start: '2025-08-04', end: '2025-08-15', issues: [
      { s: 'CAGUI: natural language filter on data-table', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix NL filter resets pagination state', t: 'Bug', p: 'Medium', sp: 2, m: 'Alice' },
      { s: 'CAGUI: workspace analytics dashboard', t: 'Story', p: 'Medium', sp: 8, m: 'Carlos' },
      { s: 'CAGUI: AI-generated executive summary', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix exec summary truncates at 500 characters', t: 'Bug', p: 'High', sp: 2, m: 'Eva' },
      { s: 'Performance: streaming response renders at 60fps', t: 'Task', p: 'Medium', sp: 8, m: 'Bob' },
      { s: 'CAGUI: component versioning v1 and v2 in manifest', t: 'Task', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'CAGUI: shareable dashboard snapshots', t: 'Story', p: 'Low', sp: 5, m: 'Bob' },
    ]
  },
  {
    name: '25.3 Sprint 5 (IP)', start: '2025-08-18', end: '2025-09-19', issues: [
      { s: 'PI 25.3 retrospective action items', t: 'Task', p: 'Medium', sp: 2, m: 'Bob' },
      { s: 'CAGUI: v2.0 production release', t: 'Story', p: 'Highest', sp: 5, m: 'Alice' },
      { s: 'Fix v2.0 release breaks iframe embed mode', t: 'Bug', p: 'Highest', sp: 3, m: 'Carlos' },
      { s: 'Fix v2.0 NL filter slow on large tables over 500 rows', t: 'Bug', p: 'High', sp: 3, m: 'Alice' },
      { s: 'Security: penetration test remediation', t: 'Task', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'PI 25.4 planning — features and objectives', t: 'Task', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'Dependency audit Q3 2025', t: 'Task', p: 'Low', sp: 3, m: 'Eva' },
      { s: 'CAGUI: onboarding tour improvements post-feedback', t: 'Story', p: 'Medium', sp: 5, m: 'Dana' },
    ]
  },
  // ── 2025 PI 25.4 ──
  {
    name: '25.4 Sprint 1', start: '2025-09-22', end: '2025-10-03', issues: [
      { s: 'CAGUI: multi-agent orchestration framework', t: 'Story', p: 'Highest', sp: 13, m: 'Alice' },
      { s: 'CAGUI: agent handoff protocol', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix agent deadlock on circular dependency', t: 'Bug', p: 'Highest', sp: 5, m: 'Carlos' },
      { s: 'CAGUI: audit trail for agent actions', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Fix audit trail missing tool-use events', t: 'Bug', p: 'High', sp: 2, m: 'Eva' },
      { s: 'CAGUI: Material 3 design system support', t: 'Story', p: 'Medium', sp: 8, m: 'Dana' },
      { s: 'Fix Material 3 tokens override shadcn globals', t: 'Bug', p: 'Medium', sp: 3, m: 'Dana' },
      { s: 'Load test: multi-agent under 1000 concurrent sessions', t: 'Task', p: 'High', sp: 5, m: 'Bob' },
    ]
  },
  {
    name: '25.4 Sprint 2', start: '2025-10-06', end: '2025-10-17', issues: [
      { s: 'CAGUI: visual regression test suite', t: 'Task', p: 'High', sp: 8, m: 'Bob' },
      { s: 'Fix visual regression false positives on anti-aliasing', t: 'Bug', p: 'Medium', sp: 2, m: 'Eva' },
      { s: 'CAGUI: advanced query builder UI', t: 'Story', p: 'High', sp: 13, m: 'Alice' },
      { s: 'CAGUI: query builder save and share', t: 'Story', p: 'Medium', sp: 5, m: 'Bob' },
      { s: 'CAGUI: agent memory persistence across sessions', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Fix memory persistence fails after token rotation', t: 'Bug', p: 'High', sp: 3, m: 'Carlos' },
      { s: 'CAGUI: i18n Japanese and Korean locales', t: 'Task', p: 'Medium', sp: 8, m: 'Dana' },
      { s: 'CAGUI: Material 3 design system icon pack', t: 'Story', p: 'Low', sp: 3, m: 'Eva' },
    ]
  },
  {
    name: '25.4 Sprint 3', start: '2025-10-20', end: '2025-10-31', issues: [
      { s: 'CAGUI: real-time collaborative queries', t: 'Story', p: 'High', sp: 13, m: 'Alice' },
      { s: 'CAGUI: conflict resolution for concurrent edits', t: 'Story', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'Fix OT algorithm drops changes on high latency', t: 'Bug', p: 'Highest', sp: 5, m: 'Carlos' },
      { s: 'CAGUI: presence indicators who is viewing', t: 'Story', p: 'Medium', sp: 5, m: 'Bob' },
      { s: 'Fix presence indicator shows ghost users', t: 'Bug', p: 'Medium', sp: 2, m: 'Eva' },
      { s: 'CAGUI: telemetry and usage analytics', t: 'Task', p: 'Medium', sp: 5, m: 'Carlos' },
      { s: 'Fix telemetry batching causes event loss on tab close', t: 'Bug', p: 'High', sp: 3, m: 'Carlos' },
      { s: 'CAGUI: component marketplace browse and install', t: 'Story', p: 'Low', sp: 8, m: 'Dana' },
      { s: 'Write security policy for marketplace plugins', t: 'Task', p: 'High', sp: 5, m: 'Alice' },
    ]
  },
  {
    name: '25.4 Sprint 4', start: '2025-11-03', end: '2025-11-14', issues: [
      { s: 'CAGUI: real-time collaborative queries continued', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'CAGUI: AI-powered sprint retrospective generator', t: 'Story', p: 'High', sp: 8, m: 'Alice' },
      { s: 'Fix retro generator hallucinates issue keys', t: 'Bug', p: 'High', sp: 3, m: 'Eva' },
      { s: 'CAGUI: PI planning assistant', t: 'Story', p: 'High', sp: 13, m: 'Carlos' },
      { s: 'Fix PI planning assistant ignores team capacity', t: 'Bug', p: 'High', sp: 3, m: 'Carlos' },
      { s: 'CAGUI: component marketplace publish flow', t: 'Story', p: 'Medium', sp: 8, m: 'Dana' },
      { s: 'CAGUI: marketplace component sandbox preview', t: 'Task', p: 'Medium', sp: 5, m: 'Bob' },
      { s: 'Upgrade to React 20', t: 'Task', p: 'Medium', sp: 5, m: 'Bob' },
    ]
  },
  {
    name: '25.4 Sprint 5 (IP)', start: '2025-11-17', end: '2025-12-19', issues: [
      { s: 'PI 25.4 retrospective action items', t: 'Task', p: 'Medium', sp: 2, m: 'Bob' },
      { s: 'CAGUI: v3.0 production release', t: 'Story', p: 'Highest', sp: 5, m: 'Alice' },
      { s: 'Fix v3.0 marketplace endpoint returns 503 on cold start', t: 'Bug', p: 'Highest', sp: 3, m: 'Carlos' },
      { s: 'Fix v3.0 PI planning breaks with over 20 team members', t: 'Bug', p: 'High', sp: 3, m: 'Alice' },
      { s: 'Security: SOC 2 Type II evidence collection', t: 'Task', p: 'High', sp: 8, m: 'Carlos' },
      { s: 'PI 26.1 planning — features and objectives', t: 'Task', p: 'Medium', sp: 5, m: 'Dana' },
      { s: 'Year-end dependency audit 2025', t: 'Task', p: 'Low', sp: 3, m: 'Eva' },
      { s: 'Fix v3.0 dark mode regression in Firefox', t: 'Bug', p: 'Medium', sp: 2, m: 'Dana' },
      { s: 'CAGUI: year-in-review 2025 report', t: 'Story', p: 'Low', sp: 5, m: 'Alice' },
    ]
  },
];

// ─── Main ──────────────────────────────────────────────────────────────────

let totalSprints = 0, totalIssues = 0;

for (const sprint of SPRINT_PLAN) {
  process.stdout.write(`Creating "${sprint.name}"...`);

  let sprintId;
  try {
    sprintId = await createSprint(
      sprint.name,
      sprint.start + 'T00:00:00.000Z',
      sprint.end + 'T23:59:59.000Z'
    );
    process.stdout.write(` [id=${sprintId}]`);
  } catch (e) {
    console.log(` FAILED to create sprint: ${e.message}`);
    continue;
  }

  const issueKeys = [];
  for (const issue of sprint.issues) {
    try {
      const key = await createIssue(issue.s, issue.t, issue.p, issue.sp, issue.m, sprintId);
      issueKeys.push(key);
      totalIssues++;
      await sleep(100);
    } catch (e) {
      process.stdout.write(` [issue err: ${e.message.slice(0, 80)}]`);
    }
  }

  if (issueKeys.length > 0) {
    try {
      await moveIssuesToSprint(sprintId, issueKeys);
    } catch (e) {
      process.stdout.write(` [move err: ${e.message.slice(0, 60)}]`);
    }
  }

  // Start then close the sprint so it shows as historical
  try {
    await setSprintState(sprintId, 'active', sprint.start + 'T00:00:00.000Z', sprint.end + 'T23:59:59.000Z');
    await sleep(400);
    await setSprintState(sprintId, 'closed');
    await sleep(300);
  } catch (e) {
    // state transitions are best-effort
  }

  totalSprints++;
  console.log(` ✓ ${issueKeys.length} issues`);
  await sleep(300);
}

console.log(`\nDone! Created ${totalSprints} sprints, ${totalIssues} issues.`);
