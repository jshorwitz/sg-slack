import { exec } from 'child_process';
import { promisify } from 'util';
import { ThingsTask, SlackMention } from './types.js';

const execAsync = promisify(exec);

export function buildThingsURL(
  task: ThingsTask,
  mention: SlackMention
): string {
  const defaultTags = ['Slack', 'Mention', `#${mention.channelName}`];
  const allTags = [...defaultTags, ...(task.tags || [])];

  const params = new URLSearchParams();
  params.set('title', task.title);
  if (task.notes) params.set('notes', task.notes);
  if (task.when) params.set('when', task.when);
  if (task.deadline) params.set('deadline', task.deadline);
  if (allTags.length > 0) params.set('tags', allTags.join(','));

  return `things:///add?${params.toString()}`;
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
