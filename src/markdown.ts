import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { TrackedTask } from './types.js';

export async function exportMarkdown(tasks: TrackedTask[], outputDir: string = '.cache') {
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const weekOf = getWeekOf(now);
  
  const markdown = generateExecutiveSummary(tasks, weekOf);
  
  await mkdir(outputDir, { recursive: true });
  const filename = join(outputDir, `weekly-summary-${dateStr}.md`);
  await writeFile(filename, markdown, 'utf-8');
  
  console.log(`\n📄 Exported summary to ${filename}`);
  return filename;
}

function getWeekOf(date: Date): string {
  const start = new Date(date);
  const day = start.getDay();
  const diff = start.getDate() - day + (day === 0 ? -6 : 1);
  start.setDate(diff);
  
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  
  const format = (d: Date) => {
    const month = d.toLocaleString('en-US', { month: 'short' });
    const day = d.getDate();
    return `${month} ${day}`;
  };
  
  return `${format(start)} - ${format(end)}, ${start.getFullYear()}`;
}

function generateExecutiveSummary(tasks: TrackedTask[], weekOf: string): string {
  const groupedTasks = groupTasksByPriority(tasks);
  const totalHours = calculateTotalHours(tasks);
  
  let md = `# Weekly Task Summary\n\n`;
  md += `**Week of:** ${weekOf}\n`;
  md += `**Generated:** ${new Date().toLocaleString()}\n`;
  md += `**Total Tasks:** ${tasks.length}\n`;
  md += `**Estimated Hours:** ${totalHours.toFixed(1)}h\n\n`;
  md += `---\n\n`;
  
  if (groupedTasks.high.length > 0) {
    md += `## 🔴 High Priority\n\n`;
    md += formatTaskList(groupedTasks.high);
  }
  
  if (groupedTasks.normal.length > 0) {
    md += `## 🟡 Normal Priority\n\n`;
    md += formatTaskList(groupedTasks.normal);
  }
  
  if (groupedTasks.low.length > 0) {
    md += `## 🟢 Low Priority\n\n`;
    md += formatTaskList(groupedTasks.low);
  }
  
  md += `\n---\n\n`;
  md += `## Task Details\n\n`;
  
  for (const task of tasks) {
    md += `### ${task.title}\n\n`;
    md += `- **Created:** ${new Date(task.createdAt).toLocaleString()}\n`;
    md += `- **Deadline:** ${task.deadline || 'None'}\n`;
    md += `- **Estimate:** ${task.estimateMinutes ? `${task.estimateMinutes} minutes` : 'Not set'}\n`;
    md += `- **Source:** [Slack message](${task.permalink})\n`;
    if (task.completed) {
      md += `- **Status:** ✅ Completed\n`;
    }
    md += `\n`;
  }
  
  return md;
}

function groupTasksByPriority(tasks: TrackedTask[]) {
  const groups = {
    high: [] as TrackedTask[],
    normal: [] as TrackedTask[],
    low: [] as TrackedTask[]
  };
  
  for (const task of tasks) {
    const daysUntilDeadline = task.deadline ? 
      Math.ceil((new Date(task.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : 
      Infinity;
    
    if (daysUntilDeadline <= 2) {
      groups.high.push(task);
    } else if (daysUntilDeadline <= 7) {
      groups.normal.push(task);
    } else {
      groups.low.push(task);
    }
  }
  
  return groups;
}

function formatTaskList(tasks: TrackedTask[]): string {
  let list = '';
  for (const task of tasks) {
    const estimate = task.estimateMinutes ? ` (${task.estimateMinutes}m)` : '';
    const deadline = task.deadline ? ` - Due: ${new Date(task.deadline).toLocaleDateString()}` : '';
    const status = task.completed ? ' ✅' : '';
    list += `- ${task.title}${estimate}${deadline}${status}\n`;
  }
  list += `\n`;
  return list;
}

function calculateTotalHours(tasks: TrackedTask[]): number {
  const totalMinutes = tasks.reduce((sum, task) => sum + (task.estimateMinutes || 0), 0);
  return totalMinutes / 60;
}
