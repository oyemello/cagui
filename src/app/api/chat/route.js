import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { buildSystemPrompt } from '@/lib/prompt-builder';
import { formatBankContextForPrompt } from '@/lib/data-sources/bank';
import { searchIssues, getProjects, buildJiraContext, formatJiraContextForPrompt } from '@/lib/data-sources/jira';
import { searchPages, getSpaces, buildConfluenceContext, formatConfluenceContextForPrompt } from '@/lib/data-sources/confluence';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function POST(req) {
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

    const systemPrompt = buildSystemPrompt({
      bankContext: bankContextStr,
      jiraContext: jiraContextStr,
      confluenceContext: confluenceContextStr,
    });

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      temperature: 0.2,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.map(m => ({ role: m.role, content: m.content })),
      ],
    });

    const raw = completion.choices[0].message.content || '{}';

    // Clean any accidental markdown fences
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();

    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      // If GPT returned non-JSON, wrap it as a text-only response
      parsed = { text: raw, uiSpec: null };
    }

    return NextResponse.json({
      text: parsed.text || '',
      uiSpec: parsed.uiSpec || null,
    });

  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      { text: `Error: ${error.message}`, uiSpec: null },
      { status: 500 }
    );
  }
}

async function fetchJiraContext(userMessage) {
  // Use the user's message as a hint for what to fetch
  const isSprintQuery = /sprint|board|kanban/i.test(userMessage);
  const searchQuery = userMessage.length > 10 ? userMessage.slice(0, 100) : '';

  const [projects, issueResult] = await Promise.all([
    getProjects().catch(() => []),
    searchIssues(searchQuery ? `text~"${searchQuery}" ORDER BY updated DESC` : 'ORDER BY updated DESC', 50),
  ]);

  const ctx = buildJiraContext(projects, issueResult);
  return formatJiraContextForPrompt(ctx);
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
