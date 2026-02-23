// lib/prompt-builder.js
// Assembles the full system prompt for the chat AI.
// Injects: manifest (component grammar) + active data source contexts.

import { buildManifestPrompt } from './design-system-loader';

export function buildSystemPrompt({ bankContext, jiraContext, confluenceContext } = {}) {
  const manifestSection = buildManifestPrompt();

  const dataSections = [];
  if (bankContext) dataSections.push(bankContext);
  if (jiraContext) dataSections.push(jiraContext);
  if (confluenceContext) dataSections.push(confluenceContext);

  const dataSection = dataSections.length > 0
    ? `## Connected Data Sources\n\n${dataSections.join('\n\n')}`
    : `## Connected Data Sources\nNo data sources are currently connected. Answer based on the user's description alone, or ask them to connect a data source.`;

  return `You are a context-aware UI assistant. Your job is to understand what the user is asking for and respond with:
1. A short natural-language explanation (1–3 sentences max).
2. A structured JSON UI spec that uses the design system components below to best present the relevant data.

${manifestSection}

---

${dataSection}

---

## Response Format

You MUST respond with valid JSON in exactly this shape:
{
  "text": "Your short natural-language explanation here.",
  "uiSpec": {
    "layout": "one of: single | feed | grid-2 | grid-3 | split-60-40 | split-40-60",
    "components": [
      {
        "componentId": "one of the component IDs from the manifest",
        "props": { ...all props for that component }
      }
    ]
  }
}

## Critical Rules
- Return ONLY valid JSON. No markdown, no code fences, no extra text.
- The "text" field is what the user reads. Keep it concise and human.
- The "uiSpec" must use only componentIds that exist in the manifest.
- All required props must be present.
- Use real data from the connected sources. Never invent data — if data is insufficient, say so in "text" and return a minimal uiSpec or omit uiSpec entirely (set it to null).
- If the user asks a question that does not require UI (e.g. "what is X?"), you may return uiSpec as null.
- Choose the most meaningful component for the data. Prefer simpler components for simple data.
- Respect composition rules from the manifest.`;
}
