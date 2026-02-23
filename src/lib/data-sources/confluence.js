// lib/data-sources/confluence.js
// Server-side Confluence REST API client.

const BASE = process.env.CONFLUENCE_BASE_URL;
const EMAIL = process.env.CONFLUENCE_USER_EMAIL;
const TOKEN = process.env.CONFLUENCE_API_TOKEN;

function authHeader() {
  const creds = Buffer.from(`${EMAIL}:${TOKEN}`).toString('base64');
  return { 'Authorization': `Basic ${creds}`, 'Content-Type': 'application/json' };
}

// Get all spaces the user has access to
export async function getSpaces() {
  const res = await fetch(`${BASE}/wiki/rest/api/space?limit=25&type=global`, { headers: authHeader() });
  if (!res.ok) throw new Error(`Confluence spaces fetch failed: ${res.status}`);
  const data = await res.json();
  return (data.results || []).map(s => ({ key: s.key, name: s.name, type: s.type }));
}

// Search pages by text query
export async function searchPages(query, limit = 10) {
  const cql = `type=page AND text~"${query}" ORDER BY lastmodified DESC`;
  const url = `${BASE}/wiki/rest/api/content/search?cql=${encodeURIComponent(cql)}&limit=${limit}&expand=body.storage,version,ancestors,children.page`;
  const res = await fetch(url, { headers: authHeader() });
  if (!res.ok) throw new Error(`Confluence search failed: ${res.status}`);
  const data = await res.json();
  return (data.results || []).map(normalizePage);
}

// Get pages in a specific space
export async function getPagesInSpace(spaceKey, limit = 20) {
  const url = `${BASE}/wiki/rest/api/content?spaceKey=${spaceKey}&type=page&limit=${limit}&expand=version,children.page&orderby=modified desc`;
  const res = await fetch(url, { headers: authHeader() });
  if (!res.ok) throw new Error(`Confluence space pages fetch failed: ${res.status}`);
  const data = await res.json();
  return (data.results || []).map(normalizePage);
}

// Get a single page by ID
export async function getPage(pageId) {
  const url = `${BASE}/wiki/rest/api/content/${pageId}?expand=body.storage,version,ancestors,children.page`;
  const res = await fetch(url, { headers: authHeader() });
  if (!res.ok) throw new Error(`Confluence page fetch failed: ${res.status}`);
  const data = await res.json();
  return normalizePage(data);
}

function normalizePage(page) {
  // Strip HTML tags from body for plain-text context
  const rawBody = page.body?.storage?.value || page.body?.view?.value || '';
  const plainText = rawBody.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1000);

  return {
    id: page.id,
    title: page.title,
    spaceKey: page.space?.key || page._expandable?.space?.split('/').pop(),
    url: page._links?.webui ? `${BASE}/wiki${page._links.webui}` : null,
    author: page.version?.by?.displayName,
    lastModified: page.version?.when?.slice(0, 10),
    excerpt: plainText,
    childPages: (page.children?.page?.results || []).map(c => ({
      title: c.title,
      url: c._links?.webui ? `${BASE}/wiki${c._links.webui}` : null,
    })),
    ancestors: (page.ancestors || []).map(a => a.title),
  };
}

export function buildConfluenceContext(spaces, pages) {
  return {
    source: 'confluence',
    spaces: spaces || [],
    pages: pages || [],
  };
}

export function formatConfluenceContextForPrompt(confluenceContext) {
  if (!confluenceContext) return '';
  const { spaces, pages } = confluenceContext;
  return `## Confluence Data
Spaces: ${spaces.map(s => `${s.key} (${s.name})`).join(', ')}
Pages (${pages.length}):
${pages.map(p =>
  `  [${p.spaceKey}] "${p.title}" — ${p.lastModified || 'unknown date'} — ${p.author || 'unknown author'}\n  Excerpt: ${p.excerpt?.slice(0, 200)}...`
).join('\n')}`;
}
