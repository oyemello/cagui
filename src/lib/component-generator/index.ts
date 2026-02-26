// lib/component-generator/index.js
// Orchestrates the full generation pipeline:
//   1. Check cache (LRU → SQLite)
//   2. On miss: call GPT-4o to generate JSX
//   3. Transpile + security validate with Babel
//   4. Store in cache
//   5. Return { componentId, compiledJs, fromCache }

import OpenAI from 'openai';
import { getCachedComponent, setCachedComponent, cacheKeyToComponentId } from './component-cache';
import { transpileComponent } from './transpiler';
import { buildGenerationPrompt } from '../prompt-builder';

/**
 * Main entry point. Given a generationHint from Phase 1, either returns
 * a cached component or generates a new one.
 *
 * @param {object} generationHint - From Phase 1 AI response
 *   { cacheKey: string, description: string, dataShape: object }
 * @param {object} resolvedProps - The actual data to pass to the component as props
 * @returns {{ componentId: string, fromCache: boolean, error?: string }}
 */
export async function getOrGenerateComponent(
  generationHint: { cacheKey: string; description: string; dataShape: object },
  resolvedProps: unknown
) {
  const { cacheKey, description, dataShape } = generationHint;

  // ── 1. Cache check ────────────────────────────────────────────────────────
  const cached = getCachedComponent(cacheKey);
  if (cached) {
    console.log(`[generator] cache hit: ${cacheKey} → ${cached.componentId}`);
    return { componentId: cached.componentId, fromCache: true };
  }

  console.log(`[generator] cache miss: ${cacheKey} — generating...`);

  // ── 2. GPT-4o generation call ─────────────────────────────────────────────
  let sourceCode;
  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const prompt = buildGenerationPrompt({ description, dataShape, resolvedProps });
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      temperature: 0.15,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: prompt }],
    });

    const raw = completion.choices[0].message.content || '{}';
    const parsed = JSON.parse(raw);

    if (!parsed.componentCode) {
      throw new Error('AI did not return componentCode in the response');
    }

    sourceCode = parsed.componentCode;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[generator] GPT-4o generation failed:', msg);
    return { componentId: null, fromCache: false, error: `Generation failed: ${msg}` };
  }

  // ── 3. Transpile + security validate ─────────────────────────────────────
  let compiledJs;
  try {
    compiledJs = transpileComponent(sourceCode);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[generator] transpilation/security check failed:', msg);
    return { componentId: null, fromCache: false, error: `Transpilation failed: ${msg}` };
  }

  // ── 4. Store ──────────────────────────────────────────────────────────────
  const componentId = cacheKeyToComponentId(cacheKey);
  setCachedComponent({ cacheKey, componentId, sourceCode, compiledJs });
  console.log(`[generator] stored: ${cacheKey} → ${componentId}`);

  return { componentId, fromCache: false };
}
