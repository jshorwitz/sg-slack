import { exec } from 'child_process';
import { promisify } from 'util';
import { ThingsTask, SlackMention } from './types.js';
import { cleanSlackText } from './text.js';
import { formatYMD, computeDeadline, computeWhen, normalizeEstimateMinutes } from './schedule.js';

const execAsync = promisify(exec);

export function buildThingsURL(
  task: ThingsTask,
  mention: SlackMention
): string {
  const cleanTitle = cleanSlackText(task.title);
  let cleanNotes = task.notes ? cleanSlackText(task.notes) : '';
  
  if (!cleanNotes.includes(mention.permalink)) {
    cleanNotes = cleanNotes ? `${cleanNotes}\n\nSlack: ${mention.permalink}` : `Slack: ${mention.permalink}`;
  }
  
  const estimate = normalizeEstimateMinutes(task.estimateMinutes);
  if (estimate) {
    cleanNotes = `Estimate: ${estimate}m\n\n${cleanNotes}`;
  }
  
  const when = computeWhen(task.urgency);
  const deadline = computeDeadline(mention.timestamp, task.urgency, task.deadline);
  
  const defaultTags = ['Slack', 'Mention', `#${mention.channelName}`];
  if (estimate) {
    defaultTags.push(`⏱ ${estimate}m`);
  }
  if (task.urgency === 'high') {
    defaultTags.push('Urgent');
  }
  const allTags = [...defaultTags, ...(task.tags || [])];

  const params: string[] = [];
  params.push(`title=${encodeURIComponent(cleanTitle)}`);
  params.push(`notes=${encodeURIComponent(cleanNotes)}`);
  params.push(`when=${encodeURIComponent(when)}`);
  params.push(`deadline=${encodeURIComponent(deadline)}`);
  if (allTags.length > 0) params.push(`tags=${encodeURIComponent(allTags.join(','))}`);

  return `things:///add?${params.join('&')}`;
}

export async function createThing(
  task: ThingsTask,
  mention: SlackMention,
  dryRun: boolean = false
): Promise<void> {
  const url = buildThingsURL(task, mention);

  if (dryRun) {
    console.log(`[DRY RUN] Would create task: ${task.title}`);
    console.log(`  URL: ${url}`);
    return;
  }

  try {
    await execAsync(`open "${url}"`);
    console.log(`✓ Created task: ${task.title}`);
  } catch (error) {
    console.error(`Failed to create task "${task.title}":`, error);
  }
}
