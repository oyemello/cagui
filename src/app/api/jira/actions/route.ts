import { NextResponse } from 'next/server';
import {
  updateIssueAssignee,
  transitionIssue,
  getAvailableTransitions,
  searchUserByDisplayName,
} from '@/lib/data-sources/jira';

export async function POST(req) {
  try {
    const { actions } = await req.json();

    if (!Array.isArray(actions) || actions.length === 0) {
      return NextResponse.json({ error: 'No actions provided' }, { status: 400 });
    }

    // Execute all actions concurrently; allSettled so one failure doesn't block others
    const settled = await Promise.allSettled(
      actions.map(action => executeAction(action))
    );

    const results = settled.map((r, i) => {
      const action = actions[i];
      if (r.status === 'fulfilled') return r.value;
      return {
        issueKey: action.issueKey,
        type: action.type,
        success: false,
        message: r.reason?.message || 'Unknown error',
      };
    });

    return NextResponse.json({
      results,
      successCount: results.filter(r => r.success).length,
      failureCount: results.filter(r => !r.success).length,
    });
  } catch (err) {
    console.error('[jira/actions] error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

async function executeAction(action) {
  // ── Reassign ─────────────────────────────────────────────────────────────
  if (action.type === 'reassign') {
    let accountId = action.accountId;

    // Fallback: if AI couldn't find the accountId (target user has no issues),
    // search Jira's user API by display name
    if (!accountId && action.toAssignee) {
      console.log(`[jira/actions] accountId missing for "${action.toAssignee}", searching...`);
      accountId = await searchUserByDisplayName(action.toAssignee);
    }

    if (!accountId) {
      throw new Error(
        `Cannot reassign ${action.issueKey}: no Atlassian accountId found for "${action.toAssignee}". ` +
        `Make sure the user exists in your Jira instance.`
      );
    }

    await updateIssueAssignee(action.issueKey, accountId);
    return {
      issueKey: action.issueKey,
      type: 'reassign',
      success: true,
      message: `${action.issueKey} reassigned from ${action.fromAssignee} to ${action.toAssignee}`,
    };
  }

  // ── Status transition ────────────────────────────────────────────────────
  if (action.type === 'transition') {
    let transitionId = action.transitionId || null;

    // If no transitionId supplied, resolve it from Jira's transitions API
    if (!transitionId) {
      const transitions = await getAvailableTransitions(action.issueKey);
      const match = transitions.find(
        t => t.name.toLowerCase() === (action.toStatus || '').toLowerCase()
      );
      if (!match) {
        const available = transitions.map(t => `"${t.name}"`).join(', ');
        throw new Error(
          `No transition to "${action.toStatus}" available for ${action.issueKey}. ` +
          `Available: ${available || 'none'}`
        );
      }
      transitionId = match.id;
    }

    await transitionIssue(action.issueKey, transitionId);
    return {
      issueKey: action.issueKey,
      type: 'transition',
      success: true,
      message: `${action.issueKey} moved from "${action.fromStatus}" to "${action.toStatus}"`,
    };
  }

  throw new Error(`Unknown action type: "${action.type}"`);
}
