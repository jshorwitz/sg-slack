import { execute } from '@sourcegraph/amp-sdk';
import { AmpAnalysisResult, SlackMention } from './types.js';

export async function analyzeMention(
  mention: SlackMention,
  authorName?: string,
  isVIP: boolean = false
): Promise<AmpAnalysisResult> {
  const author = authorName || mention.user;
  const vipNote = isVIP ? ' [VIP - HIGH PRIORITY]' : '';
  const prompt = `You generate actionable todos from Slack mentions to the target user.

Input:
- Message: """${mention.text}"""
- Author: ${author}${vipNote}
- Channel: #${mention.channelName}
- Permalink: ${mention.permalink}
- Timestamp: ${mention.timestamp.toISOString()}

Rules:
- Output JSON only matching this schema:
  {"tasks":[{"title":string,"notes":string,"when?":string,"deadline?":string,"tags?":string[],"estimate_minutes?":number,"urgency?":"low"|"normal"|"high"}], "rationale?": string}
- If no action is needed, return {"tasks":[]}.
- Keep titles concise and clean (under 80 chars), removing Slack markup like <@USER> mentions.
- Include the Slack permalink in notes.
- Set "when" to "today", "tomorrow", or a date (YYYY-MM-DD).
- Provide "estimate_minutes" for each task (common values: 15, 30, 60, 90, 120, 180).
- Set "urgency" to "high" if the task needs immediate attention (today/tomorrow) OR if the author is marked as VIP, "normal" for tasks due within a week, or "low" for longer-term items.
- If urgent or VIP, set an earlier "deadline" (today, tomorrow, or specific date). Otherwise, leave deadline empty to default to next week.
- Suggest relevant tags based on the content.
- Be decisive: extract clear action items.

Output JSON only:`;

  let lastResult = '';

  for await (const msg of execute({ prompt })) {
    if (msg.type === 'result' && 'result' in msg) {
      lastResult = msg.result;
    }
  }

  try {
    const cleaned = lastResult
      .trim()
      .replace(/^```(?:json)?\s*\n?/i, '')
      .replace(/\n?```\s*$/i, '')
      .trim();
    
    const parsed = JSON.parse(cleaned);
    
    for (const task of parsed.tasks || []) {
      if (!task.notes) {
        task.notes = '';
      }
      if (!task.notes.includes(mention.permalink)) {
        task.notes = `${task.notes}\n\nSlack: ${mention.permalink}`.trim();
      }
    }

    return parsed;
  } catch (error) {
    console.error(`Failed to parse Amp response for ${mention.id}:`, error);
    return { tasks: [] };
  }
}
