#!/usr/bin/env node
import { mkdir, writeFile, readFile } from 'fs/promises';
import { join } from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { loadState } from '../src/state.js';
import { TrackedTask } from '../src/types.js';

const execAsync = promisify(exec);

type WeekRange = { start: Date; end: Date };

interface ThingsTaskFull {
  id: string;
  name: string;
  notes: string;
  status: string;
  tags: string[];
  dueDate?: string;
  scheduledDate?: string;
}

function startOfWeek(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setHours(0, 0, 0, 0);
  date.setDate(diff);
  return date;
}

function endOfWeek(d: Date): Date {
  const start = startOfWeek(d);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return end;
}

function getWeekRange(d: Date): WeekRange {
  return { start: startOfWeek(d), end: endOfWeek(d) };
}

function getLastWeekRange(d: Date): WeekRange {
  const lastWeekDate = new Date(startOfWeek(d));
  lastWeekDate.setDate(lastWeekDate.getDate() - 7);
  return { start: startOfWeek(lastWeekDate), end: endOfWeek(lastWeekDate) };
}

function inRange(date: Date | undefined, range: WeekRange): boolean {
  if (!date || isNaN(date.getTime())) return false;
  return date >= range.start && date <= range.end;
}

function parseDate(s?: string): Date | undefined {
  if (!s) return undefined;
  const d = new Date(s);
  return isNaN(d.getTime()) ? undefined : d;
}

function relevantDate(task: TrackedTask): Date | undefined {
  return parseDate(task.deadline) ?? parseDate(task.when) ?? parseDate(task.createdAt);
}

function groupTasksByPriority(tasks: TrackedTask[]) {
  const groups = {
    high: [] as TrackedTask[],
    normal: [] as TrackedTask[],
    low: [] as TrackedTask[],
  };

  for (const task of tasks) {
    const deadline = parseDate(task.deadline);
    const now = new Date();
    const daysUntil = deadline ? Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : Infinity;

    if (!deadline || isNaN(deadline.getTime())) {
      groups.low.push(task);
    } else if (daysUntil <= 2) {
      groups.high.push(task);
    } else if (daysUntil <= 7) {
      groups.normal.push(task);
    } else {
      groups.low.push(task);
    }
  }

  return groups;
}

function calculateTotalHours(tasks: TrackedTask[]): number {
  const totalMinutes = tasks.reduce((sum, t) => sum + (t.estimateMinutes || 0), 0);
  return totalMinutes / 60;
}

function formatTaskList(tasks: TrackedTask[]): string {
  return tasks.map(t => {
    const estimate = t.estimateMinutes ? ` (${t.estimateMinutes}m)` : '';
    const deadline = t.deadline ? ` - Due: ${new Date(t.deadline).toLocaleDateString()}` : '';
    const status = t.completed ? ' ✅' : '';
    return `- ${t.title}${estimate}${deadline}${status}`;
  }).join('\n') + '\n';
}

function formatWeekLabel(range: WeekRange): string {
  const fmt = (d: Date) => `${d.toLocaleString('en-US', { month: 'short' })} ${d.getDate()}`;
  return `${fmt(range.start)} - ${fmt(range.end)}, ${range.start.getFullYear()}`;
}

function getNextWeekRange(d: Date): WeekRange {
  const nextWeekDate = new Date(d);
  nextWeekDate.setDate(nextWeekDate.getDate() + 7);
  return { start: startOfWeek(nextWeekDate), end: endOfWeek(nextWeekDate) };
}

async function getThingsTasks(): Promise<ThingsTaskFull[]> {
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
      
      if (notes && notes.includes('https://sourcegraph.slack.com/archives/')) {
        results.push({
          id: todo.id(),
          name: todo.name(),
          notes: notes.substring(0, 200),
          status: status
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

function categorizeTask(task: ThingsTaskFull): string {
  const name = task.name.toLowerCase();
  const notes = task.notes.toLowerCase();
  
  if (name.includes('campaign') || name.includes('ads') || name.includes('stackadapt') || name.includes('airbase')) {
    return 'Paid Media & Advertising';
  }
  if (name.includes('email') || name.includes('loom') || name.includes('automation')) {
    return 'Marketing Operations';
  }
  if (name.includes('review') && (name.includes('pr') || name.includes('code') || name.includes('tracking'))) {
    return 'Engineering Reviews';
  }
  if (name.includes('respond to') || name.includes('ping') || name.includes('follow up') || name.includes('check if')) {
    return 'Communications & Follow-ups';
  }
  if (name.includes('gcp') || name.includes('vercel') || name.includes('permission') || name.includes('access')) {
    return 'Infrastructure & Access';
  }
  if (name.includes('data') || name.includes('analysis') || name.includes('report') || name.includes('analytics')) {
    return 'Data & Analytics';
  }
  
  return 'General Tasks';
}

interface TaskCategory {
  name: string;
  tasks: ThingsTaskFull[];
  highPriority: number;
  totalCount: number;
}

async function main() {
  console.log('📊 Generating weekly executive summary...\n');
  
  console.log('Fetching paid media data...');
  try {
    await execAsync('node dist/scripts/fetch-paid-media.js');
  } catch (error) {
    console.log('Warning: Could not fetch paid media data, using placeholders');
  }
  
  console.log('Fetching tasks from Things...');
  const thingsTasks = await getThingsTasks();
  
  const now = new Date();
  const thisWeek = getWeekRange(now);
  const nextWeek = getNextWeekRange(now);

  const openTasks = thingsTasks.filter(t => t.status === 'open');
  const completedTasks = thingsTasks.filter(t => t.status === 'completed');
  
  // Categorize open tasks
  const categories = new Map<string, TaskCategory>();
  
  for (const task of openTasks) {
    const category = categorizeTask(task);
    if (!categories.has(category)) {
      categories.set(category, {
        name: category,
        tasks: [],
        highPriority: 0,
        totalCount: 0
      });
    }
    
    const cat = categories.get(category)!;
    cat.tasks.push(task);
    cat.totalCount++;
    
    // Treat all as normal priority for now
    cat.highPriority = 0;
  }
  
  const state = await loadState();

  const dateStr = now.toISOString().split('T')[0];
  const outfile = join('.cache', `weekly-summary-${dateStr}.md`);
  await mkdir('.cache', { recursive: true });

  const header = `# Executive Weekly Summary

**Week of:** ${formatWeekLabel(thisWeek)}
**Generated:** ${now.toLocaleString()}

`;

  let md = header;
  md += `## ✅ What was completed last week\n\n`;
  md += `- Items: ${completedTasks.length}\n\n`;
  md += completedTasks.length ? `_${completedTasks.length} tasks completed._\n` : '_No completed items recorded last week._\n';
  md += `\n---\n\n`;

  md += `## 🗓️ Current Tasks (by category)\n\n`;
  md += `- **Total Open Tasks:** ${openTasks.length}\n\n`;

  const sortedCategories = Array.from(categories.values()).sort((a, b) => b.totalCount - a.totalCount);
  
  for (const category of sortedCategories) {
    const highPriorityBadge = category.highPriority > 0 ? ` 🔴 (${category.highPriority} urgent)` : '';
    md += `### ${category.name}${highPriorityBadge}\n`;
    md += `- **Count:** ${category.totalCount}\n`;
    
    const sampleTasks = category.tasks.slice(0, 3);
    md += `- **Examples:**\n`;
    for (const task of sampleTasks) {
      md += `  - ${task.name}\n`;
    }
    if (category.tasks.length > 3) {
      md += `  - _...and ${category.tasks.length - 3} more_\n`;
    }
    md += `\n`;
  }

  if (sortedCategories.length === 0) {
    md += `_No active tasks for this week._\n\n`;
  }

  md += `---\n\n`;
  md += `## 📊 Paid Media Performance (Last Week)\n\n`;
  
  let paidMediaData: any = null;
  try {
    const dataFile = await readFile('.cache/paid-media-data.json', 'utf-8');
    paidMediaData = JSON.parse(dataFile);
  } catch (error) {
    console.log('Using placeholder paid media data');
  }
  
  md += `### Google Ads\n`;
  if (paidMediaData?.google) {
    md += `- Spend: $${paidMediaData.google.spend.toFixed(2)}\n`;
    md += `- Impressions: ${paidMediaData.google.impressions.toLocaleString()}\n`;
    md += `- Clicks: ${paidMediaData.google.clicks.toLocaleString()}\n`;
    md += `- Conversions: ${paidMediaData.google.conversions}\n`;
    md += `- CPC: $${paidMediaData.google.cpc.toFixed(2)}\n`;
    md += `- CVR: ${paidMediaData.google.cvr.toFixed(2)}%\n\n`;
  } else {
    md += `- Spend: $___\n`;
    md += `- Impressions: ___\n`;
    md += `- Clicks: ___\n`;
    md += `- Conversions: ___\n`;
    md += `- CPC: $___\n`;
    md += `- CVR: ___%\n\n`;
  }
  
  md += `### Reddit Ads\n`;
  if (paidMediaData?.reddit) {
    md += `- Spend: $${paidMediaData.reddit.spend.toFixed(2)}\n`;
    md += `- Impressions: ${paidMediaData.reddit.impressions.toLocaleString()}\n`;
    md += `- Clicks: ${paidMediaData.reddit.clicks.toLocaleString()}\n`;
    md += `- Conversions: ${paidMediaData.reddit.conversions}\n`;
    md += `- CPC: $${paidMediaData.reddit.cpc.toFixed(2)}\n`;
    md += `- CVR: ${paidMediaData.reddit.cvr.toFixed(2)}%\n\n`;
  } else {
    md += `- Spend: $___\n`;
    md += `- Impressions: ___\n`;
    md += `- Clicks: ___\n`;
    md += `- Conversions: ___\n`;
    md += `- CPC: $___\n`;
    md += `- CVR: ___%\n\n`;
  }
  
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
  
  md += `### Total Paid Media\n`;
  md += `- Total Spend: $___\n`;
  md += `- Total Conversions: ___\n`;
  md += `- Overall CPA: $___\n`;
  md += `- Overall CVR: ___%\n\n`;
  
  md += `**Key Insights:**\n`;
  md += `- TBD\n\n`;
  
  if (paidMediaData?.topCampaigns) {
    md += `**Top Performing Campaigns:**\n`;
    paidMediaData.topCampaigns.forEach((campaign: string, i: number) => {
      md += `${i + 1}. ${campaign}\n`;
    });
    md += `\n`;
  } else {
    md += `**Top Performing Campaigns:**\n`;
    md += `1. TBD\n`;
    md += `2. TBD\n`;
    md += `3. TBD\n\n`;
  }
  
  md += `---\n\n`;
  md += `## 🎯 Paid Media Plan (Next Week)\n\n`;
  md += `### Budget Allocation\n`;
  md += `- Google Ads: $___\n`;
  md += `- Reddit Ads: $___\n`;
  md += `- Microsoft Ads: $___\n`;
  md += `- LinkedIn Ads: $___\n`;
  md += `- X.com Ads: $___\n`;
  md += `- **Total Budget:** $___\n\n`;
  
  md += `### Campaigns to Launch/Update\n`;
  md += `- [ ] Campaign 1\n`;
  md += `- [ ] Campaign 2\n`;
  md += `- [ ] Campaign 3\n\n`;
  
  md += `### Tests to Run\n`;
  md += `- [ ] Test 1\n`;
  md += `- [ ] Test 2\n\n`;
  
  md += `### Optimizations\n`;
  md += `- [ ] Optimization 1\n`;
  md += `- [ ] Optimization 2\n\n`;
  
  md += `---\n\n`;
  md += `## 🔭 Next Week's Focus (${formatWeekLabel(nextWeek)})\n\n`;
  
  const nextWeekTasks = openTasks.slice(0, Math.min(5, openTasks.length));
  
  if (nextWeekTasks.length > 0) {
    md += `**Planned Tasks:** ${nextWeekTasks.length}\n\n`;
    
    // Categorize next week's tasks
    const nextWeekCategories = new Map<string, ThingsTaskFull[]>();
    for (const task of nextWeekTasks) {
      const category = categorizeTask(task);
      if (!nextWeekCategories.has(category)) {
        nextWeekCategories.set(category, []);
      }
      nextWeekCategories.get(category)!.push(task);
    }
    
    for (const [catName, tasks] of Array.from(nextWeekCategories.entries()).sort((a, b) => b[1].length - a[1].length)) {
      md += `**${catName}** (${tasks.length}):\n`;
      tasks.slice(0, 2).forEach(t => md += `  - ${t.name}\n`);
      if (tasks.length > 2) md += `  - _...and ${tasks.length - 2} more_\n`;
      md += `\n`;
    }
  } else {
    md += `_No tasks scheduled for next week yet._\n\n`;
  }
  
  md += `**Key Focus Areas:**\n`;
  md += `- [ ] Priority 1 (based on tasks above)\n`;
  md += `- [ ] Priority 2\n`;
  md += `- [ ] Priority 3\n\n`;
  
  md += `**Paid Media Strategy:**\n`;
  md += `- TBD (based on last week's performance above)\n\n`;
  
  md += `**Risks/Blockers:**\n`;
  md += `- TBD\n\n`;

  md += `---\n\n`;
  md += `## 📈 Traffic Analysis\n\n`;
  
  md += `### Sourcegraph.com (Google Analytics 4)\n`;
  if (paidMediaData?.traffic?.sourcegraph) {
    const sg = paidMediaData.traffic.sourcegraph;
    md += `- Sessions: ${sg.sessions.toLocaleString()}\n`;
    md += `- Users: ${sg.users.toLocaleString()}\n`;
    md += `- Pageviews: ${sg.pageviews.toLocaleString()}\n`;
    md += `- Conversions: ${sg.conversions}\n`;
    md += `- Conversion Rate: ${sg.conversionRate.toFixed(2)}%\n\n`;
    
    if (sg.topSources.length > 0) {
      md += `**Top Traffic Sources:**\n`;
      sg.topSources.slice(0, 5).forEach((source: any, i: number) => {
        md += `${i + 1}. ${source.source}: ${source.sessions.toLocaleString()} sessions\n`;
      });
      md += `\n`;
    }
  } else {
    md += `- Sessions: ___\n`;
    md += `- Users: ___\n`;
    md += `- Pageviews: ___\n`;
    md += `- Conversions: ___\n`;
    md += `- Conversion Rate: ___%\n\n`;
  }
  
  md += `### AmpCode.com (PostHog)\n`;
  if (paidMediaData?.traffic?.ampcode) {
    const amp = paidMediaData.traffic.ampcode;
    md += `- Sessions: ${amp.sessions.toLocaleString()}\n`;
    md += `- Users: ${amp.users.toLocaleString()}\n`;
    md += `- Pageviews: ${amp.pageviews.toLocaleString()}\n`;
    md += `- Conversions: ${amp.conversions}\n`;
    md += `- Conversion Rate: ${amp.conversionRate.toFixed(2)}%\n\n`;
    
    if (amp.topSources.length > 0) {
      md += `**Top Traffic Sources:**\n`;
      amp.topSources.slice(0, 5).forEach((source: any, i: number) => {
        md += `${i + 1}. ${source.source}: ${source.sessions.toLocaleString()} sessions\n`;
      });
      md += `\n`;
    }
  } else {
    md += `- Sessions: ___\n`;
    md += `- Users: ___\n`;
    md += `- Pageviews: ___\n`;
    md += `- Conversions: ___\n`;
    md += `- Conversion Rate: ___%\n\n`;
  }



  await writeFile(outfile, md, 'utf-8');
  console.log(`✅ Exported summary to ${outfile}`);
}

main().catch(err => {
  console.error('Failed to generate weekly summary:', err);
  process.exit(1);
});
