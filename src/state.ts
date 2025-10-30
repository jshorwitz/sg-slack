import { readFile, writeFile, mkdir } from 'fs/promises';
import { State } from './types.js';

const STATE_FILE = '.cache/processed.json';

export async function loadState(): Promise<State> {
  try {
    const data = await readFile(STATE_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    return { processed: [] };
  }
}

export async function saveState(state: State): Promise<void> {
  await mkdir('.cache', { recursive: true });
  state.lastRun = new Date().toISOString();
  await writeFile(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
}
