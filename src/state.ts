import { readFile, writeFile, mkdir } from 'fs/promises';
import { State, TrackedTask } from './types.js';

const STATE_FILE = '.cache/processed.json';

export async function loadState(): Promise<State> {
  try {
    const data = await readFile(STATE_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    if (!parsed.tasks) {
      parsed.tasks = [];
    }
    return parsed;
  } catch (error) {
    return { processed: [], tasks: [] };
  }
}

export async function saveState(state: State): Promise<void> {
  await mkdir('.cache', { recursive: true });
  state.lastRun = new Date().toISOString();
  await writeFile(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

export function addTrackedTask(state: State, task: TrackedTask): void {
  if (!state.tasks) {
    state.tasks = [];
  }
  state.tasks.push(task);
}

export function updateTrackedTask(
  state: State,
  predicate: (task: TrackedTask) => boolean,
  patch: Partial<TrackedTask>
): void {
  if (!state.tasks) return;
  
  for (const task of state.tasks) {
    if (predicate(task)) {
      Object.assign(task, patch);
    }
  }
}

export function listPendingTrackedTasks(state: State): TrackedTask[] {
  if (!state.tasks) return [];
  return state.tasks.filter(t => !t.slackNotified);
}
