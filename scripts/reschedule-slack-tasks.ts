#!/usr/bin/env node
import { exec } from 'child_process';
import { promisify } from 'util';
import { computeWhen, formatYMD, nextWeekDate } from '../src/schedule.js';

const execAsync = promisify(exec);

interface SlackTask {
  id: string;
  name: string;
  tags: string[];
  notes: string;
}

async function getAllSlackTasks(): Promise<SlackTask[]> {
  const script = `
    ObjC.import('stdlib');
    const app = Application('Things3');
    app.includeStandardAdditions = true;
    
    const allTodos = app.toDos();
    const results = [];
    
    for (let i = 0; i < allTodos.length; i++) {
      const todo = allTodos[i];
      const status = todo.status();
      const notes = todo.notes();
      
      if (status === 'open' && notes && notes.includes('https://sourcegraph.slack.com/archives/')) {
        const tagNames = todo.tagNames();
        results.push({
          id: todo.id(),
          name: todo.name(),
          tags: Array.isArray(tagNames) ? tagNames : [],
          notes: notes
        });
      }
    }
    
    JSON.stringify(results);
  `;
  
  try {
    const { stdout } = await execAsync(`osascript -l JavaScript -e '${script.replace(/'/g, "'\\''")}'`);
    return JSON.parse(stdout.trim() || '[]');
  } catch (error) {
    console.error('Error querying Things:', error);
    return [];
  }
}

async function updateTaskSchedule(taskId: string, when: string): Promise<void> {
  const parsedDate = when === 'today' ? new Date() : new Date(when);
  const dateStr = parsedDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  
  const script = `
    tell application "Things3"
      set theTodo to to do id "${taskId}"
      set scheduled date of theTodo to (current date)
      set scheduled date of theTodo to date "${dateStr}"
    end tell
  `;
  
  try {
    await execAsync(`osascript -e '${script.replace(/'/g, "'\\''")}'`);
    await new Promise(resolve => setTimeout(resolve, 300));
  } catch (error) {
    console.error(`Error updating task ${taskId}:`, error);
  }
}

function determineUrgency(tags: string[]): 'low' | 'normal' | 'high' {
  if (tags.includes('Urgent')) {
    return 'high';
  }
  
  return 'low';
}

async function main() {
  console.log('🔄 Rescheduling Slack tasks in Things...\n');
  
  const tasks = await getAllSlackTasks();
  console.log(`Found ${tasks.length} Slack task(s)\n`);
  
  let rescheduled = 0;
  
  for (const task of tasks) {
    const urgency = determineUrgency(task.tags);
    const when = computeWhen(urgency);
    
    console.log(`📝 ${task.name}`);
    console.log(`   Urgency: ${urgency}`);
    console.log(`   New schedule: ${when}`);
    
    await updateTaskSchedule(task.id, when);
    rescheduled++;
    
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  
  console.log(`\n✅ Rescheduled ${rescheduled} task(s)`);
}

main().catch(err => {
  console.error('Failed to reschedule tasks:', err);
  process.exit(1);
});
