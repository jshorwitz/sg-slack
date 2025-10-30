import { execute } from '@sourcegraph/amp-sdk';
import { AmpAnalysisResult, SlackMention } from './types.js';

export async function analyzeMention(
  mention: SlackMention
): Promise<AmpAnalysisResult> {
  const prompt = `You generate actionable todos from Slack mentions to @joel.horwitz.

Input:
- Message: """${mention.text}"""
- Author: ${mention.user}
- Channel: #${mention.channelName}
- Permalink: ${mention.permalink}
- Timestamp: ${mention.timestamp.toISOString()}

Rules:
- Output JSON only matching this schema:
  {"tasks":[{"title":string,"notes":string,"when?":string,"deadline?":string,"tags?":string[]}], "rationale?": string}
- If no action is needed, return {"tasks":[]}.
- Keep titles concise (under 80 chars).
- Include the Slack permalink in notes.
- Set "when" to "today", "tomorrow", or a date (YYYY-MM-DD).
- Suggest relevant tags based on the content.
- Be decisive: extract clear action items.

Output JSON only:`;

  let lastResult = '';

  for await (const msg of execute({ prompt })) {
    if (msg.type === 'result') {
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
      task.notes = `${task.notes}\n\nSlack: ${mention.permalink}`.trim();
    }

    return parsed;
  } catch (error) {
    console.error(`Failed to parse Amp response for ${mention.id}:`, error);
    return { tasks: [] };
  }
}
