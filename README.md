# CAGUI — Context-Aware Generative UI

A Next.js application that connects to live Jira and Confluence data and responds to natural language queries by generating purpose-built React components on demand.

Rather than selecting from a fixed widget library, the AI writes a React component specifically shaped to the query, passes real live data into it, and caches it — so the same question a second time costs nothing extra.

> For a full explanation of how everything works, read [HOW_IT_WORKS.md](./HOW_IT_WORKS.md).
> For integrating the generative pipeline into an existing project, read [INTEGRATION.md](./INTEGRATION.md).

---

## Three response modes

Every query goes through GPT-4o, which scores the request before responding:

**Clarify** — when the request is ambiguous (vague metric, unclear visual type, unknown scope), the AI asks one focused question with 2–4 concrete options. Max two rounds, then it renders regardless.

**Render** — when the request is clear. The AI returns a UI spec with real data already embedded in props, plus generation hints describing what to build. Custom components are generated, Babel-transpiled, security-validated, and cached.

**Actions** — when the user wants to change something in Jira (reassign issues, move statuses). The AI proposes changes with reasons; the user confirms before anything is written.

---

## Project structure

```
/src
  /app
    page.jsx                     — Chat interface
    /api
      /chat/route.js             — Phase 1 (AI decision) + Phase 2 (component generation)
      /component/[id]/route.js   — Serves compiled component factory bodies
      /jira/route.js             — Jira read proxy
      /jira/actions/route.js     — Jira write proxy (reassign, transition)
      /confluence/route.js       — Confluence read proxy
  /components
    /chat
      ChatThread.jsx             — Message list
      ChatInput.jsx              — Textarea with suggestion chips
      MessageBubble.jsx          — Renders text, clarify card, action card, or UI components
      ClarifyCard.jsx            — Question + option buttons
      ActionCard.jsx             — Proposed Jira changes with confirm/dismiss
    UIRenderer.jsx               — Resolves componentId → static or generated component
    GeneratedComponentLoader.jsx — Fetches factory body, evaluates via new Function()
  /lib
    prompt-builder.js            — Phase 1 system prompt + Phase 2 generation prompt
    design-system-loader.js      — Formats manifest for AI injection
    /component-generator
      index.js                   — Cache check → generate → store orchestration
      component-cache.js         — LRU (30 hot) + SQLite (persistent)
      db.js                      — SQLite schema
      transpiler.js              — Babel transpile + AST security validation
      import-allowlist.js        — Allowed imports and forbidden identifiers
    /data-sources
      jira.js                    — Jira REST API v3 + Agile v1 client
      confluence.js              — Confluence REST API client
      bank.js                    — Client-side bank data parser
      historical-sprints.js      — Static 2024–2025 sprint data

/design-systems/shadcn
  manifest.json                  — Design system grammar (v2.0)
  registry.jsx                   — Maps static componentIds → React components
  /components
    SprintBoard.jsx
    ConfluenceSummary.jsx

/scripts
  create-historical-sprints.mjs  — Seeds Jira with historical sprint data

/data                            — SQLite DB, created at runtime (gitignored)
```

---

## Setup

**Prerequisites:** Node.js 20+, Jira Cloud API token, Confluence Cloud API token, OpenAI API key (GPT-4o).

```bash
# 1. Install dependencies
npm install

# 2. Create .env.local
OPENAI_API_KEY=sk-proj-...
JIRA_BASE_URL=https://your-domain.atlassian.net
JIRA_USER_EMAIL=your@email.com
JIRA_API_TOKEN=your-jira-token
CONFLUENCE_BASE_URL=https://your-domain.atlassian.net
CONFLUENCE_USER_EMAIL=your@email.com
CONFLUENCE_API_TOKEN=your-confluence-token
ACTIVE_DESIGN_SYSTEM=shadcn

# 3. Run
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**Optional — seed historical sprint data** (enables year-over-year comparisons):
```bash
node scripts/create-historical-sprints.mjs
```

---

## Key dependencies

| Package | Purpose |
|---------|---------|
| `openai` | GPT-4o for Phase 1 (decisions) and Phase 2 (component generation) |
| `@babel/core` + plugins | Transpile and AST-validate AI-generated JSX |
| `better-sqlite3` | Persistent component cache |
| `lru-cache` | In-memory hot cache (30 most recent components) |
| `recharts` | Charting library available to generated components |
| shadcn/ui | Component primitives (Card, Chart, Badge, Tabs, etc.) |

---

## Extending the system

**Add a new static component:** Build it in `design-systems/shadcn/components/`, add to `registry.jsx`, add a description to `manifest.json`. The AI will use it automatically.

**Change how generated components look:** Edit `buildGenerationPrompt()` in `src/lib/prompt-builder.js`. The chart pattern examples there control what Recharts patterns the AI follows.

**Add a new data source:** Create a client in `src/lib/data-sources/`, write a `format*ForPrompt()` function, wire it into `src/app/api/chat/route.js`, and pass it to `buildSystemPrompt()`.

**Swap the design system:** Set `ACTIVE_DESIGN_SYSTEM` in `.env.local`, create a folder in `design-systems/` with a manifest and registry, update `design-system-loader.js`.
