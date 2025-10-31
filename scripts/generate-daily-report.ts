#!/usr/bin/env node
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { loadState } from '../src/state.js';
import { TrackedTask } from '../src/types.js';

type TaskPriority = 'high' | 'normal' | 'low';

function parseDate(s?: string): Date | undefined {
  if (!s) return undefined;
  const d = new Date(s);
  return isNaN(d.getTime()) ? undefined : d;
}

function getTasksByDeadline(tasks: TrackedTask[], targetDate: Date): { high: TrackedTask[], normal: TrackedTask[], low: TrackedTask[] } {
  const groups = {
    high: [] as TrackedTask[],
    normal: [] as TrackedTask[],
    low: [] as TrackedTask[]
  };

  const startOfDay = new Date(targetDate);
  startOfDay.setHours(0, 0, 0, 0);
  
  const endOfDay = new Date(targetDate);
  endOfDay.setHours(23, 59, 59, 999);

  for (const task of tasks) {
    if (task.completed) continue;
    
    const deadline = parseDate(task.deadline);
    const when = parseDate(task.when);
    
    const isScheduledForDay = when && when >= startOfDay && when <= endOfDay;
    const isDueOnDay = deadline && deadline >= startOfDay && deadline <= endOfDay;
    
    if (isScheduledForDay || isDueOnDay) {
      const daysUntilDeadline = deadline ? 
        Math.ceil((deadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : 
        Infinity;
      
      if (daysUntilDeadline <= 1) {
        groups.high.push(task);
      } else if (daysUntilDeadline <= 3) {
        groups.normal.push(task);
      } else {
        groups.low.push(task);
      }
    }
  }

  return groups;
}

function formatTaskList(tasks: TrackedTask[]): string {
  if (tasks.length === 0) {
    return '_No tasks_\n\n';
  }
  
  return tasks.map(t => {
    const estimate = t.estimateMinutes ? ` (${t.estimateMinutes}m)` : '';
    const deadline = t.deadline ? ` - Due: ${new Date(t.deadline).toLocaleDateString()}` : '';
    return `- [${t.title}](${t.permalink})${estimate}${deadline}`;
  }).join('\n') + '\n\n';
}

function calculateTotalHours(tasks: TrackedTask[]): number {
  const totalMinutes = tasks.reduce((sum, t) => sum + (t.estimateMinutes || 0), 0);
  return totalMinutes / 60;
}

async function main() {
  console.log('📊 Generating daily report...\n');
  
  const state = await loadState();
  const tasks = state.tasks ?? [];

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  const grouped = getTasksByDeadline(tasks, tomorrow);
  const allTomorrowTasks = [...grouped.high, ...grouped.normal, ...grouped.low];

  const dateStr = tomorrow.toISOString().split('T')[0];
  const outfile = join('.cache', `daily-report-${dateStr}.md`);
  await mkdir('.cache', { recursive: true });

  const tomorrowStr = tomorrow.toLocaleDateString('en-US', { 
    weekday: 'long', 
    month: 'long', 
    day: 'numeric', 
    year: 'numeric' 
  });

  let md = `# Daily Report - ${tomorrowStr}\n\n`;
  md += `**Generated:** ${new Date().toLocaleString()}\n\n`;
  
  md += `---\n\n`;
  md += `## 📋 Tasks for Tomorrow\n\n`;
  md += `- **Total Tasks:** ${allTomorrowTasks.length}\n`;
  md += `- **Estimated Hours:** ${calculateTotalHours(allTomorrowTasks).toFixed(1)}h\n\n`;

  if (grouped.high.length > 0) {
    md += `### 🔴 High Priority (${grouped.high.length})\n\n`;
    md += formatTaskList(grouped.high);
  }

  if (grouped.normal.length > 0) {
    md += `### 🟡 Normal Priority (${grouped.normal.length})\n\n`;
    md += formatTaskList(grouped.normal);
  }

  if (grouped.low.length > 0) {
    md += `### 🟢 Low Priority (${grouped.low.length})\n\n`;
    md += formatTaskList(grouped.low);
  }

  if (allTomorrowTasks.length === 0) {
    md += `_No tasks scheduled for tomorrow._\n\n`;
  }

  md += `---\n\n`;
  md += `## 📊 Paid Media Performance (Last 24 Hours)\n\n`;
  md += `### Google Ads\n`;
  md += `- Spend: $___\n`;
  md += `- Impressions: ___\n`;
  md += `- Clicks: ___\n`;
  md += `- Conversions: ___\n`;
  md += `- CPC: $___\n`;
  md += `- CVR: ___%\n\n`;
  
  md += `### Reddit Ads\n`;
  md += `- Spend: $___\n`;
  md += `- Impressions: ___\n`;
  md += `- Clicks: ___\n`;
  md += `- Conversions: ___\n`;
  md += `- CPC: $___\n`;
  md += `- CVR: ___%\n\n`;
  
  md += `### Microsoft Ads (Bing)\n`;
  md += `- Spend: $___\n`;
  md += `- Impressions: ___\n`;
  md += `- Clicks: ___\n`;
  md += `- Conversions: ___\n`;
  md += `- CPC: $___\n`;
  md += `- CVR: ___%\n\n`;
  
  md += `### LinkedIn Ads\n`;
  md += `- Spend: $___\n`;
  md += `- Impressions: ___\n`;
  md += `- Clicks: ___\n`;
  md += `- Conversions: ___\n`;
  md += `- CPC: $___\n`;
  md += `- CVR: ___%\n\n`;
  
  md += `### X.com Ads (Twitter)\n`;
  md += `- Spend: $___\n`;
  md += `- Impressions: ___\n`;
  md += `- Clicks: ___\n`;
  md += `- Conversions: ___\n`;
  md += `- CPC: $___\n`;
  md += `- CVR: ___%\n\n`;
  
  md += `### Total Paid Media (24h)\n`;
  md += `- Total Spend: $___\n`;
  md += `- Total Conversions: ___\n`;
  md += `- Overall CPA: $___\n`;
  md += `- Overall CVR: ___%\n\n`;
  
  md += `**Top Performing Campaigns:**\n`;
  md += `1. TBD\n`;
  md += `2. TBD\n`;
  md += `3. TBD\n\n`;
  
  md += `**Issues/Alerts:**\n`;
  md += `- TBD\n\n`;
  
  md += `---\n\n`;
  md += `## 🎯 Focus Areas for Tomorrow\n\n`;
  md += `_Fill in your top 3 priorities:_\n\n`;
  md += `1. [ ] Priority 1\n`;
  md += `2. [ ] Priority 2\n`;
  md += `3. [ ] Priority 3\n\n`;

  await writeFile(outfile, md, 'utf-8');
  console.log(`✅ Exported daily report to ${outfile}`);
}

main().catch(err => {
  console.error('Failed to generate daily report:', err);
  process.exit(1);
});
