# Integrating CAGUI into an Existing Project

This guide is for teams who already have a product with their own AI setup, Jira API integration, and chat/query interface — and want to add CAGUI's two core capabilities on top:

1. **Generative component pipeline** — AI generates purpose-built React components at query time, caches them, reuses them
2. **Clarification loop** — AI asks focused questions before generating when the request is ambiguous

You do not need to adopt CAGUI's chat interface, data fetching, or Jira/Confluence clients. These are separable.

---

## What you're actually adopting

Think of CAGUI's value as two distinct layers:

```
┌─────────────────────────────────────────────────────┐
│  Layer 2 — Generative Component Pipeline            │
│  (the part you want)                                │
│                                                     │
│  • AI decides: clarify | render | static            │
│  • GPT-4o writes JSX for novel visualisations       │
│  • Babel transpiles + AST security validates        │
│  • SQLite + LRU cache (same query = zero tokens)    │
│  • Browser evaluates factory via new Function()     │
└─────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────┐
│  Layer 1 — Data + Chat Infrastructure               │
│  (you already have this)                            │
│                                                     │
│  • Your AI setup (model, prompts, context)          │
│  • Your Jira / data API clients                     │
│  • Your chat or query UI                            │
└─────────────────────────────────────────────────────┘
```

The integration point is: **after your AI has decided what to show, CAGUI takes over the rendering decision and component generation.**

---

## Core files to port

These files have no dependencies on CAGUI's chat UI or data sources. They are self-contained:

### Server-side (Node.js / Next.js API route)

| File | What it does |
|------|-------------|
| `src/lib/component-generator/index.js` | Main entry point — `getOrGenerateComponent(hint, props)` |
| `src/lib/component-generator/component-cache.js` | LRU + SQLite two-tier cache |
| `src/lib/component-generator/db.js` | SQLite schema and helpers |
| `src/lib/component-generator/transpiler.js` | Babel transpile + AST security validation |
| `src/lib/component-generator/import-allowlist.js` | Security boundary (allowed imports, forbidden identifiers) |
| `src/lib/prompt-builder.js` | `buildGenerationPrompt()` only — the Phase 2 prompt |
| `src/app/api/component/[id]/route.js` | Serves compiled factory bodies to the browser |

### Client-side (React)

| File | What it does |
|------|-------------|
| `src/components/GeneratedComponentLoader.jsx` | Fetches + evaluates a generated component |
| `src/components/chat/ClarifyCard.jsx` | Renders a clarification question with option buttons |

### Optional (if you want the full clarification loop UI)

| File | What it does |
|------|-------------|
| `src/components/chat/ActionCard.jsx` | Proposed Jira changes with confirm/dismiss |
| `src/components/UIRenderer.jsx` | Resolves componentId → static or generated component |

---

## Dependencies to install

```bash
npm install better-sqlite3 lru-cache @babel/core @babel/plugin-transform-react-jsx @babel/plugin-transform-modules-commonjs
```

Your project likely already has `openai`, `react`, `recharts`, and your shadcn/ui components. If not, add them too.

---

## Step-by-step integration

### Step 1 — Copy the component generator

Copy `src/lib/component-generator/` into your project. No changes needed unless your path aliases differ from `@/`.

Create the data directory and add it to `.gitignore`:
```
/data/
```

The SQLite database will be created automatically at `./data/generated-components.db` on first use.

### Step 2 — Copy the Phase 2 prompt builder

From `src/lib/prompt-builder.js`, copy only the `buildGenerationPrompt()` function. This is the prompt that tells GPT-4o how to write the JSX component — it includes the exact Recharts patterns, shadcn card structure, and security constraints the generated code must follow.

You do not need `buildSystemPrompt()` — that's CAGUI's Phase 1 prompt which wraps your existing AI setup.

### Step 3 — Add the component serving API route

Copy `src/app/api/component/[id]/route.js` into your API layer. This route serves the compiled factory body to the browser when `GeneratedComponentLoader` requests it.

If you're not using Next.js App Router, implement the equivalent:
```
GET /api/component/:id
→ Returns: { factoryBody: "<string>" }
→ 404 if not cached
```

### Step 4 — Copy the client loader

Copy `src/components/GeneratedComponentLoader.jsx` into your component tree.

Update the `INJECTED_DEPS` map to match your project's installed packages. The map must include every import the AI might write:

```js
const INJECTED_DEPS = {
  'react':                    React,
  'recharts':                 Recharts,
  'lucide-react':             LucideReact,
  '@/components/ui/card':     YourCardComponents,
  '@/components/ui/chart':    YourChartComponents,
  // ... add whatever your AI will import
};
```

The `import-allowlist.js` file controls what the AI is *allowed* to import. Keep these two in sync — if you add a dep to `INJECTED_DEPS`, add its module path to `ALLOWED_IMPORTS` too.

---

## Integrating with your existing AI

This is where your existing setup connects to the CAGUI pipeline. The pattern:

```
Your AI call
    ↓
AI returns response JSON
    ↓
Does response contain a "generationHint"?
    ├── No  → render normally (your existing path)
    └── Yes → call getOrGenerateComponent(hint, props)
                  ↓
              returns { componentId: "generated-xxxx", fromCache: boolean }
                  ↓
              render <GeneratedComponentLoader componentId={...} props={...} />
```

### What your AI needs to return

When the AI decides a custom component is needed, it should include a `generationHint` in its response:

```json
{
  "text": "Here's the velocity trend across the last 4 sprints.",
  "generationHint": {
    "cacheKey": "jira:velocity-trend:last-4-sprints",
    "description": "Line chart showing story points completed per sprint over the last 4 sprints. X-axis: sprint name. Y-axis: story points. Single line with dots. Purpose: show velocity trend.",
    "dataShape": {
      "title": "string",
      "data": [{ "sprint": "string", "storyPoints": "number" }]
    }
  },
  "componentProps": {
    "title": "Velocity — Last 4 Sprints",
    "data": [
      { "sprint": "26.1 Sprint 1", "storyPoints": 34 },
      { "sprint": "26.1 Sprint 2", "storyPoints": 41 }
    ]
  }
}
```

### Updating your existing AI prompt

Add a section to your system prompt that teaches the AI when and how to request generation:

```
## Component Generation

You can request a custom React component when no existing widget fits the user's request well.
This includes: charts, graphs, tables, stat summaries, comparisons, trend visualisations,
and any analytical view that is specific to the exact query.

When you want a custom component, include a "generationHint" in your response:
- "cacheKey": stable lowercase kebab-case identifying this component type
  Format: <dataSource>:<what-it-shows>:<scope>
  e.g. "jira:velocity-trend:sprint", "jira:team-workload:assignee"
  Same question must always produce the same key.
- "description": what to build — chart type, axes, data shown, purpose. Be specific.
- "dataShape": the props shape the component will receive.

Include the real data in "componentProps" alongside the hint.
```

### Calling `getOrGenerateComponent`

In your API route, after your AI call:

```js
import { getOrGenerateComponent } from '@/lib/component-generator/index';

const aiResponse = await yourAiCall(messages);

if (aiResponse.generationHint) {
  const result = await getOrGenerateComponent(
    aiResponse.generationHint,
    aiResponse.componentProps
  );

  if (result.error) {
    // handle generation failure
  }

  // Return componentId to the client
  return {
    text: aiResponse.text,
    componentId: result.componentId,   // "generated-a1b2c3d4"
    componentProps: aiResponse.componentProps,
    fromCache: result.fromCache,
  };
}

// Otherwise handle normally
```

### Rendering on the client

```jsx
import { GeneratedComponentLoader } from '@/components/GeneratedComponentLoader';

function YourResponseRenderer({ response }) {
  if (response.componentId?.startsWith('generated-')) {
    return (
      <GeneratedComponentLoader
        componentId={response.componentId}
        props={response.componentProps}
      />
    );
  }

  // Your existing rendering path
  return <YourExistingRenderer response={response} />;
}
```

---

## Adding the clarification loop

The clarification loop is a UX pattern, not a hard dependency. It works like this:

1. Your AI returns `{ mode: "clarify", question: "...", options: ["...", "..."] }` instead of a response
2. You render `<ClarifyCard>` with the question and options
3. The user picks an option (or types a custom answer)
4. That answer is appended to the message history and sent back to the AI
5. The AI now has enough context to render

### What to add to your AI prompt

```
## Clarification

Before generating a component, evaluate whether you have enough information.
Score the request on:
  S1. METRIC — do you know exactly what to measure?
  S2. BREAKDOWN — do you know how to slice the data?
  S3. VISUAL — do you know the exact chart or table type?
  S4. SCOPE — do you know the time range or filter?

If two or more are unclear, respond with:
{
  "mode": "clarify",
  "question": "One specific question (1 sentence)",
  "options": ["Option A", "Option B", "Option C"]
}

Rules:
- Ask ONE question at a time
- Provide 2–4 short, concrete, mutually exclusive options
- After 2 clarification rounds, always render regardless
- When following up, acknowledge the user's previous answer briefly
```

### Render the ClarifyCard

Copy `src/components/chat/ClarifyCard.jsx`. Wire it to your message renderer:

```jsx
if (response.mode === 'clarify') {
  return (
    <ClarifyCard
      question={response.question}
      options={response.options}
      onAnswer={(answer) => sendMessage(answer)}
    />
  );
}
```

The `ClarifyCard` shows the question, renders clickable option buttons, and has a free-text fallback. After the user answers, it shows a "Answered ✓" state and disables further input.

---

## What the generated components look like

The AI generates self-contained React JSX wrapped in a shadcn `Card`. A typical output:

```jsx
import React from 'react';
import { BarChart, Bar, XAxis, CartesianGrid } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function GeneratedComponent(props) {
  const { title = '', data = [] } = props;

  const chartConfig = {
    storyPoints: { label: 'Story Points', color: 'var(--chart-1)' },
  };

  return (
    <Card className="shadow-none border-border">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig}>
          <BarChart data={data}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="sprint" tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="storyPoints" fill="var(--color-storyPoints)" radius={4} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
```

This code is transpiled to a CommonJS factory, stored in SQLite, and served to the browser where it runs via `new Function()` with the dependency map injected. No dynamic imports, no network calls from the component itself.

---

## Security considerations

The generated code runs in the browser, not a server sandbox. The security model relies on:

1. **Server-side AST validation** before caching — malicious patterns are caught before they ever reach a client
2. **`new Function()` scope isolation** — no access to the module system, no closure over your app's state
3. **Explicit dependency injection** — the component can only use what you pass in `INJECTED_DEPS`

For additional hardening in a production enterprise environment:
- Consider running the generation and validation in a separate isolated process or serverless function
- Review `import-allowlist.js` and trim it to only what you actually need
- Log all generated component source code for audit purposes (the `source_code` column in SQLite stores the original)
- Add rate limiting to the component generation endpoint

---

## Cache management

The SQLite database grows indefinitely. For production, add a cleanup job:

```sql
-- Remove components not accessed in the last 30 days
DELETE FROM generated_components WHERE last_hit_at < (strftime('%s','now') - 2592000);
```

Or expose an admin endpoint to clear the cache and force regeneration on the next request.

---

## Troubleshooting

**"Factory did not return a React component function"**
The AI generated code with no default export. Check `buildGenerationPrompt()` — the rule about `export default function GeneratedComponent` must be present.

**"Component not found: generated-xxxx"**
The component was in the SQLite cache but the server restarted and the DB was not found, or the DB file was deleted. Ask the user to re-submit the query — it will regenerate.

**Generation succeeds but chart renders blank**
The props shape doesn't match what the component expects. Check that `componentProps` passed to `getOrGenerateComponent` uses the same keys defined in `dataShape`.

**ClarifyCard options not showing**
The AI returned `mode: "clarify"` but `options` is empty or not an array. Add a fallback: if `options` is empty, render a plain text input instead of option buttons.
