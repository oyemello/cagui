# How CAGUI Works

This document explains the system end-to-end — the decisions behind it, the data flow, and how each piece connects. Read this before reading the integration guide.

---

## The core idea

Most AI-powered dashboards work like this:

> AI picks from a list of pre-built widgets → renders the one that fits best

CAGUI works differently:

> AI writes a React component specifically for the question → that component is cached and reused

The difference matters. A pre-built widget library gives you 20 ways to display data. A generative pipeline gives you an unlimited number of purpose-built components, each shaped exactly to the query that produced it. "Compare workload between two assignees in January 2025" gets a component designed for that comparison — not a generic bar chart repurposed for it.

---

## System overview

```
User types a question
        │
        ▼
┌───────────────────────────────────────────────────┐
│  /api/chat  (Phase 1)                             │
│                                                   │
│  1. Fetch live data (Jira, Confluence)            │
│  2. Build system prompt:                          │
│       - Design system manifest                   │
│       - Live data summaries                       │
│       - Historical sprint context                 │
│  3. Call GPT-4o                                   │
│  4. Parse response mode:                          │
│       clarify → return question + options         │
│       actions → return proposed Jira changes      │
│       render  → proceed to Phase 2                │
└───────────────────────┬───────────────────────────┘
                        │ (render mode only)
                        ▼
┌───────────────────────────────────────────────────┐
│  /api/chat  (Phase 2)                             │
│                                                   │
│  For each "generate:<cacheKey>" component:        │
│  1. Check LRU cache → cache hit? serve it         │
│  2. Check SQLite → cache hit? warm LRU, serve it  │
│  3. Cache miss: call GPT-4o with component prompt │
│  4. Parse JSX from response                       │
│  5. Babel transpile + AST security validate       │
│  6. Store in SQLite + LRU                         │
│  7. Return componentId ("generated-a1b2c3d4")     │
└───────────────────────┬───────────────────────────┘
                        │
                        ▼
┌───────────────────────────────────────────────────┐
│  Client: UIRenderer                               │
│                                                   │
│  For each component in uiSpec:                    │
│    "generated-*"  → GeneratedComponentLoader      │
│    "sprint-board" → static SprintBoard component  │
│    "confluence-*" → static ConfluenceSummary      │
└───────────────────────┬───────────────────────────┘
                        │
                        ▼
┌───────────────────────────────────────────────────┐
│  GeneratedComponentLoader                         │
│                                                   │
│  1. GET /api/component/generated-a1b2c3d4         │
│  2. Receive { factoryBody: "..." }                │
│  3. new Function('__deps__', factoryBody)         │
│  4. Call factory with INJECTED_DEPS map           │
│  5. Render returned component with props          │
└───────────────────────────────────────────────────┘
```

---

## Phase 1 — The AI decision

The first GPT-4o call receives a system prompt made of four parts:

**1. Design system manifest**
Describes the two static components (sprint-board, confluence-summary) and the design principles the AI should follow. Everything else must be generated.

**2. Live data context**
Formatted Jira summaries: issue counts by status/type/priority/assignee, story point totals, the active sprint, and the full raw issue list (used only for board layouts and accountId lookups). Confluence spaces and pages if relevant.

**3. Historical context**
When the query looks like a comparison or trend question, this includes live summaries of all closed sprints (grouped by PI) plus a static dataset of 2024–2025 sprint history.

**4. Instructions**
The routing strategy, the clarification scoring system, the W-Questions quality gate, and the three response format shapes.

The AI scores the request on four dimensions before responding:
- **S1. Metric** — what exactly is being measured?
- **S2. Breakdown** — how is the data sliced?
- **S3. Visual** — what type of chart or table?
- **S4. Scope** — what time range or filter?

If two or more are unclear, it responds with `clarify`. If all four are clear enough, it responds with `render`. If the user wants to change something in Jira, it responds with `actions`.

### The clarify response

```json
{
  "mode": "clarify",
  "question": "What would you like to see in the sprint report?",
  "options": ["Velocity over time", "Issue breakdown by type", "Team workload", "Completion rate"]
}
```

The UI renders this as a card with clickable option buttons. The user's answer goes back into the message history. The AI then re-scores with the new information. After at most two rounds, it always renders.

### The render response

```json
{
  "mode": "render",
  "text": "Here is the workload breakdown...",
  "uiSpec": {
    "layout": "feed",
    "components": [
      {
        "componentId": "generate:jira:workload-bar-chart:assignee",
        "props": { "title": "Workload by Assignee", "data": [...real data...] }
      }
    ]
  },
  "generationHints": {
    "jira:workload-bar-chart:assignee": {
      "cacheKey": "jira:workload-bar-chart:assignee",
      "description": "Horizontal bar chart showing issue count and story points per assignee for the current sprint. WHO: all assignees. WHAT: issue count + story points. WHEN: current sprint. WHERE: horizontal bar chart sorted by story points descending. WHY: to identify workload imbalance.",
      "dataShape": {
        "title": "string",
        "data": [{ "assignee": "string", "issues": "number", "storyPoints": "number" }]
      }
    }
  }
}
```

Key things to notice:
- The `props` in `uiSpec.components` contain **real data** extracted from the live Jira context — not placeholders
- The `generationHints` map describes **what to build** — it's the brief for Phase 2
- The cache key is stable: `jira:workload-bar-chart:assignee` will always map to the same component ID, so the same question never triggers Phase 2 twice

### The actions response

```json
{
  "mode": "actions",
  "text": "I can balance the workload by moving 3 issues from Marshd Mello to mello third.",
  "actions": [
    {
      "type": "reassign",
      "issueKey": "TES-42",
      "accountId": "70121:f3f5d2e3-...",
      "fromAssignee": "Marshd Mello",
      "toAssignee": "mello third",
      "reason": "Marshd Mello has 12 open issues; mello third has 4."
    }
  ]
}
```

The UI shows this as a confirmation card. The user reads the proposed changes and either confirms or dismisses. Nothing is written to Jira until the user explicitly confirms.

---

## Phase 2 — Component generation

For each component in `uiSpec.components` whose `componentId` starts with `generate:`, the server runs Phase 2.

**Cache check first.** The cache key (`jira:workload-bar-chart:assignee`) is hashed to a component ID (`generated-a1b2c3d4`). LRU is checked first (30 hot components in memory), then SQLite (persistent across restarts). Cache hit = return immediately, no GPT call.

**Cache miss = generate.** The second GPT-4o call receives:
- The component description (from `generationHint`)
- The props shape (`dataShape`)
- The real data being passed (`resolvedProps` = the props from the uiSpec component)
- Exact Recharts + shadcn chart patterns to follow
- Security rules (what imports are allowed, how to structure the code)

The AI returns:
```json
{ "componentCode": "import React from 'react';\nimport { ... } from 'recharts';\n..." }
```

**Transpile and validate.** The JSX source goes through a Babel pipeline:
1. Transform JSX → `React.createElement()` calls
2. Transform ES modules → CommonJS `require()` calls
3. Custom security AST plugin validates:
   - Every import is on the allowlist
   - No forbidden identifiers (`eval`, `fetch`, `XMLHttpRequest`, `localStorage`, etc.)
   - No access to `window`, `document`, `process`, `global`
   - No dynamic imports
   - No URL-like string literals

If validation fails, the component is discarded and the user sees an error card.

**Wrap as factory.** The transpiled CommonJS code is wrapped in a factory function:

```js
// Stored in SQLite as factoryBody:
var _require = function(mod) { return __deps__[mod] || {}; };
var React = __deps__['react'];
var module = { exports: {} };
var exports = module.exports;

// ... transpiled component code ...

return module.exports.default || module.exports;
```

This factory takes `__deps__` (a dependency map) as its only argument and returns the component function. No global scope access, no module system — completely self-contained.

**Store.** The factory body is stored in SQLite indexed by both `cache_key` and `component_id`. The LRU cache is warmed. `hit_count` and `last_hit_at` are tracked.

---

## Client-side execution

`GeneratedComponentLoader` fetches the factory body from `/api/component/[id]`, then:

```js
const factory = new Function('__deps__', factoryBody);
const Component = factory(INJECTED_DEPS);
```

`INJECTED_DEPS` is a static map of everything the component is allowed to use:
- `react` → React
- `recharts` → all Recharts primitives
- `lucide-react` → all Lucide icons
- `@/components/ui/card` → Card, CardHeader, CardContent, CardFooter, etc.
- `@/components/ui/chart` → ChartContainer, ChartTooltip, etc.
- `@/components/ui/badge`, `tabs`, `progress`, `separator`, `tooltip`, `skeleton`
- `@/lib/utils` → `cn()`

The component function is then rendered with the props that came from the AI's `uiSpec`:

```jsx
<Component {...props} />
```

A React error boundary wraps the render — if the component throws, the user sees a clean error card instead of a crashed page.

---

## The design system manifest

`design-systems/shadcn/manifest.json` is the contract between the project and the AI. It defines:

- **What static components exist** and when to use them (currently only `sprint-board` and `confluence-summary`)
- **What layouts are available** and what they mean
- **Design principles** — clarity, fit, space, restraint, completeness, specificity

The AI reads this before every response. It tells the AI: "these are the only pre-built things you have; everything else you must generate."

To add a new static component: add it to the manifest, add it to `registry.jsx`, and build the React component. The AI will start using it automatically.

To change how the AI designs generated components: edit `buildGenerationPrompt()` in `prompt-builder.js`. The chart pattern examples there directly control what Recharts patterns the AI follows.

---

## The cache

Two tiers:

| Tier | Implementation | Capacity | Survives restart? |
|------|---------------|----------|-------------------|
| Hot | LRU (in-memory) | 30 components | No |
| Cold | SQLite | Unlimited | Yes |

Cache key format: `<dataSource>:<what-it-shows>:<scope>`
Examples: `jira:velocity-trend:sprint`, `jira:workload-bar:assignee`, `jira:issue-type-donut:current`

The same conceptual question always produces the same cache key, regardless of phrasing. "Who has the most work?" and "show me workload by team member" should both produce `jira:workload-bar:assignee` — because the AI generates the key based on what it's showing, not what was asked.

Component IDs are a deterministic hash of the cache key: `"generated-" + djb2hash(cacheKey).toString(16).padStart(8, '0')`.

The SQLite database lives at `./data/generated-components.db` (gitignored). It is created automatically on first run.

---

## Data flow for a specific example

**Query:** "Compare tasks assigned to mello main and mello second in January 2025"

1. **Intent detection** — `parseDateRange()` in `chat/route.js` detects "january 2025" → `{ from: "2025-01-01", to: "2025-01-31" }`

2. **Data fetch** — `getIssuesByDateRange('TES', '2025-01-01', '2025-01-31', 200)` fetches all 17 issues created in that window

3. **Alias resolution** — The system prompt tells the AI "mello main" → "Marshd Mello"

4. **Phase 1 scoring:**
   - S1 (metric): issue count + story points — clear
   - S2 (breakdown): by two specific assignees — clear
   - S3 (visual): comparison — the AI picks a grouped bar chart
   - S4 (scope): January 2025 — clear
   - All four clear → render

5. **Phase 1 response:** `generationHint` for `jira:assignee-comparison-bar:jan-2025` with props containing the 17 issues split by the two assignees

6. **Phase 2:** GPT-4o generates a grouped bar chart component. Babel validates. Stored as `generated-c3f7a2b1`.

7. **Client:** `GeneratedComponentLoader` fetches `/api/component/generated-c3f7a2b1`, evaluates with `new Function()`, renders with the real January 2025 data.

8. **Next time** same query → cache hit at step 6 → Phase 2 skipped entirely.

---

## What makes this different from a widget library

| Widget library approach | CAGUI approach |
|------------------------|----------------|
| 20–50 pre-built components | Unlimited purpose-built components |
| AI picks the closest fit | AI designs exactly what's needed |
| Generic bar chart for all comparisons | A comparison chart built for this specific data shape |
| New visualization = new component to build | New visualization = a new generation |
| Fast to render (already built) | First render generates; subsequent renders are cached |
| Layout decisions made by developers | Layout decisions made by AI based on data shape |
| Adding features = writing code | Adding features = refining the generation prompt |

The trade-off: first render of a new component type takes a second GPT-4o call (~2–5s). Every subsequent render of that component type is instant from cache. In a team environment, the first person to ask a question pays the generation cost; everyone else gets it free.