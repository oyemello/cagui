import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { buildSystemPrompt } from '@/lib/prompt-builder';
import { formatBankContextForPrompt } from '@/lib/data-sources/bank';
import { searchIssues, getSprintIssues, getAllProjectIssues, getIssuesByDateRange, getProjects, getActiveSprint, getHistoricalSprintSummaries, buildJiraContext, formatJiraContextForPrompt } from '@/lib/data-sources/jira';
import { searchPages, getSpaces, buildConfluenceContext, formatConfluenceContextForPrompt } from '@/lib/data-sources/confluence';
import { formatHistoricalContextForPrompt } from '@/lib/data-sources/historical-sprints';
import { getOrGenerateComponent } from '@/lib/component-generator/index';

export async function POST(req) {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  try {
    const { messages, bankData, activeDataSources = [] } = await req.json();

    // Get last user message to understand intent for data fetching
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')?.content || '';

    // Build data contexts in parallel
    const [bankContextStr, jiraContextStr, confluenceContextStr] = await Promise.all([
      // Bank: summarize client-side data if provided
      activeDataSources.includes('bank') && bankData
        ? Promise.resolve(formatBankContextForPrompt(bankData))
        : Promise.resolve(null),

      // Jira: fetch live data if connected
      activeDataSources.includes('jira')
        ? fetchJiraContext(lastUserMsg).catch(e => {
            console.error('Jira fetch error:', e.message);
            return `## Jira Data\nError fetching Jira data: ${e.message}`;
          })
        : Promise.resolve(null),

      // Confluence: fetch live data if connected
      activeDataSources.includes('confluence')
        ? fetchConfluenceContext(lastUserMsg).catch(e => {
            console.error('Confluence fetch error:', e.message);
            return `## Confluence Data\nError fetching Confluence data: ${e.message}`;
          })
        : Promise.resolve(null),
    ]);

    // Historical sprint data: static context + live summaries from Jira closed sprints
    let historicalContext = null;
    if (activeDataSources.includes('jira')) {
      const isHistoricalQuery = /compare|last year|previous|2024|2025|history|trend|velocity|over time|PI\s*\d|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\b\d{2}[\s\/]\d{2,4}/i.test(lastUserMsg);
      const [staticContext, liveSummaries] = await Promise.all([
        Promise.resolve(formatHistoricalContextForPrompt()),
        // Only fetch live historical summaries for comparison/trend queries (expensive call)
        isHistoricalQuery
          ? getHistoricalSprintSummaries(2, 'TES').catch(() => [])
          : Promise.resolve([]),
      ]);

      const liveSummarySection = liveSummaries.length > 0
        ? `\n\n## Live Historical Sprint Summaries (from Jira — ${liveSummaries.length} closed sprints)\n` +
          liveSummaries.map(s =>
            `  ${s.sprintName} [PI ${s.pi}] (${s.startDate} → ${s.endDate}): ` +
            `${s.issueCount} issues, ${s.totalStoryPoints}pts | ` +
            `Types: ${Object.entries(s.byType).map(([t,n]) => `${t}:${n}`).join(', ')} | ` +
            `Team: ${Object.entries(s.teamPoints).sort(([,a],[,b])=>(b as number)-(a as number)).map(([m,p]) => `${m}=${p}pts/${(s.teamIssues as Record<string,number>)[m]}issues`).join(', ')}`
          ).join('\n')
        : '';

      historicalContext = staticContext + liveSummarySection;
    }

    const systemPrompt = buildSystemPrompt({
      bankContext: bankContextStr,
      jiraContext: jiraContextStr,
      confluenceContext: confluenceContextStr,
      historicalContext,
    });

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      temperature: 0.2,
      response_format: { type: 'json_object' }, // forces pure JSON, no markdown wrapping
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.map(m => ({ role: m.role, content: m.content })),
      ],
    });

    const raw = completion.choices[0].message.content || '{}';

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Fallback: try stripping any stray fences then re-parse
      const cleaned = raw.replace(/```json\s*/gi, '').replace(/```\s*/gi, '').trim();
      try {
        parsed = JSON.parse(cleaned);
      } catch {
        parsed = { text: raw, uiSpec: null };
      }
    }

    // ── Clarify mode: AI needs more context before rendering ────────────────
    if (parsed.mode === 'clarify') {
      return NextResponse.json({
        text: null,
        uiSpec: null,
        clarify: {
          question: parsed.question || parsed.text || 'Could you give me a bit more detail?',
          options: parsed.options || [],
        },
      });
    }

    // ── Actions mode: AI proposes Jira write operations ──────────────────────
    if (parsed.mode === 'actions') {
      return NextResponse.json({
        text: parsed.text || 'Here are the proposed changes:',
        uiSpec: null,
        actions: parsed.actions || [],
      });
    }

    // ── Phase 2: Generate custom components in parallel ──────────────────────
    let uiSpec = parsed.uiSpec || null;

    // Build hints map: support both legacy single `generationHint` and new `generationHints` map
    const hintsMap = parsed.generationHints || {};
    if (parsed.generationHint && !Object.keys(hintsMap).length) {
      // Legacy fallback: single hint — key it by its cacheKey
      hintsMap[parsed.generationHint.cacheKey] = parsed.generationHint;
    }

    if (Object.keys(hintsMap).length && uiSpec?.components?.length) {
      const generatedComponents = await Promise.all(
        uiSpec.components.map(async (item) => {
          if (!item.componentId?.startsWith('generate:')) return item;

          // Extract cacheKey from componentId: "generate:jira:velocity:sprint" → "jira:velocity:sprint"
          const cacheKey = item.componentId.slice('generate:'.length);
          const hint = hintsMap[cacheKey];

          if (!hint) {
            console.error(`[chat/route] no generationHint found for cacheKey: ${cacheKey}`);
            return { ...item, componentId: '__generation_error__', props: { error: `No hint for ${cacheKey}` } };
          }

          const result = await getOrGenerateComponent(hint, item.props || {});

          if (result.error) {
            console.error('[chat/route] generation failed:', result.error);
            return { ...item, componentId: '__generation_error__', props: { error: result.error } };
          }

          console.log(`[chat/route] ${result.fromCache ? 'cache hit' : 'generated'}: ${result.componentId}`);
          return { ...item, componentId: result.componentId };
        })
      );

      uiSpec = { ...uiSpec, components: generatedComponents };
    }

    return NextResponse.json({
      text: parsed.text || '',
      uiSpec,
    });

  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      { text: `Error: ${error.message}`, uiSpec: null },
      { status: 500 }
    );
  }
}

// Month name → zero-padded month number
const MONTH_MAP = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
  january: '01', february: '02', march: '03', april: '04', june: '06',
  july: '07', august: '08', september: '09', october: '10', november: '11', december: '12',
};

// Parse expressions like "jan 25", "january 2025", "jan 2025" → { from, to } ISO date strings
function parseDateRange(msg) {
  // Match "jan 25" or "january 2025" or "jan 2025"
  const m = msg.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{2,4})\b/i);
  if (!m) return null;
  const monthNum = MONTH_MAP[m[1].toLowerCase().slice(0, 3)];
  let year = m[2];
  if (year.length === 2) year = '20' + year;
  const from = `${year}-${monthNum}-01`;
  // Last day of month
  const lastDay = new Date(Number(year), Number(monthNum), 0).getDate();
  const to = `${year}-${monthNum}-${String(lastDay).padStart(2, '0')}`;
  return { from, to };
}

async function fetchJiraContext(userMessage) {
  const isSprintOnlyQuery = /\b(sprint board|kanban board|active sprint|current sprint|in progress|sprint view)\b/i.test(userMessage);
  const dateRange = parseDateRange(userMessage);
  const isDateRangeQuery = !!dateRange;

  // Default: fetch ALL project issues so analytics queries have complete data.
  // Only narrow to sprint-only when the user explicitly asks for a sprint board view.
  const [projects, sprint, issueResult] = await Promise.all([
    getProjects().catch(() => []),
    getActiveSprint(2).catch(() => null),
    isDateRangeQuery
      ? getIssuesByDateRange('TES', dateRange.from, dateRange.to, 200)
      : isSprintOnlyQuery
        ? getSprintIssues('TES')
        : getAllProjectIssues('TES'),
  ]);

  const ctx = buildJiraContext(projects, issueResult, sprint);
  // Annotate the context label if we fetched a specific date range
  const baseContext = formatJiraContextForPrompt(ctx);
  if (isDateRangeQuery) {
    return baseContext.replace(
      '## Jira Data (Live — PI 26.1, 2026)',
      `## Jira Data (filtered: ${dateRange.from} to ${dateRange.to})`
    );
  }
  return baseContext;
}

async function fetchConfluenceContext(userMessage) {
  const searchQuery = userMessage.length > 5 ? userMessage.slice(0, 80) : 'home';

  const [spaces, pages] = await Promise.all([
    getSpaces().catch(() => []),
    searchPages(searchQuery, 8).catch(() => []),
  ]);

  const ctx = buildConfluenceContext(spaces, pages);
  return formatConfluenceContextForPrompt(ctx);
}
