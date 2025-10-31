#!/usr/bin/env node
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { loadState } from '../src/state.js';
function startOfWeek(d) {
    const date = new Date(d);
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    date.setHours(0, 0, 0, 0);
    date.setDate(diff);
    return date;
}
function endOfWeek(d) {
    const start = startOfWeek(d);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return end;
}
function getWeekRange(d) {
    return { start: startOfWeek(d), end: endOfWeek(d) };
}
function getLastWeekRange(d) {
    const lastWeekDate = new Date(startOfWeek(d));
    lastWeekDate.setDate(lastWeekDate.getDate() - 7);
    return { start: startOfWeek(lastWeekDate), end: endOfWeek(lastWeekDate) };
}
function inRange(date, range) {
    if (!date || isNaN(date.getTime()))
        return false;
    return date >= range.start && date <= range.end;
}
function parseDate(s) {
    if (!s)
        return undefined;
    const d = new Date(s);
    return isNaN(d.getTime()) ? undefined : d;
}
function relevantDate(task) {
    return parseDate(task.deadline) ?? parseDate(task.when) ?? parseDate(task.createdAt);
}
function groupTasksByPriority(tasks) {
    const groups = {
        high: [],
        normal: [],
        low: [],
    };
    for (const task of tasks) {
        const deadline = parseDate(task.deadline);
        const now = new Date();
        const daysUntil = deadline ? Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : Infinity;
        if (!deadline || isNaN(deadline.getTime())) {
            groups.low.push(task);
        }
        else if (daysUntil <= 2) {
            groups.high.push(task);
        }
        else if (daysUntil <= 7) {
            groups.normal.push(task);
        }
        else {
            groups.low.push(task);
        }
    }
    return groups;
}
function calculateTotalHours(tasks) {
    const totalMinutes = tasks.reduce((sum, t) => sum + (t.estimateMinutes || 0), 0);
    return totalMinutes / 60;
}
function formatTaskList(tasks) {
    return tasks.map(t => {
        const estimate = t.estimateMinutes ? ` (${t.estimateMinutes}m)` : '';
        const deadline = t.deadline ? ` - Due: ${new Date(t.deadline).toLocaleDateString()}` : '';
        const status = t.completed ? ' ✅' : '';
        return `- ${t.title}${estimate}${deadline}${status}`;
    }).join('\n') + '\n';
}
function formatWeekLabel(range) {
    const fmt = (d) => `${d.toLocaleString('en-US', { month: 'short' })} ${d.getDate()}`;
    return `${fmt(range.start)} - ${fmt(range.end)}, ${range.start.getFullYear()}`;
}
async function main() {
    console.log('📊 Generating weekly executive summary...\n');
    const state = await loadState();
    const tasks = state.tasks ?? [];
    const now = new Date();
    const thisWeek = getWeekRange(now);
    const lastWeek = getLastWeekRange(now);
    const completedLastWeek = tasks.filter(t => t.completed === true && inRange(relevantDate(t), lastWeek));
    const activeThisWeek = tasks.filter(t => {
        if (t.completed)
            return false;
        const rel = relevantDate(t);
        const deadline = parseDate(t.deadline);
        const overdue = deadline ? deadline < thisWeek.start : false;
        return overdue || inRange(rel, thisWeek);
    });
    const grouped = groupTasksByPriority(activeThisWeek);
    const dateStr = now.toISOString().split('T')[0];
    const outfile = join('.cache', `weekly-summary-${dateStr}.md`);
    await mkdir('.cache', { recursive: true });
    const header = `# Executive Weekly Summary

**Week of:** ${formatWeekLabel(thisWeek)}
**Generated:** ${now.toLocaleString()}

`;
    const completedHours = calculateTotalHours(completedLastWeek);
    const activeHours = calculateTotalHours(activeThisWeek);
    let md = header;
    md += `## ✅ What was completed last week\n\n`;
    md += `- Items: ${completedLastWeek.length}\n`;
    md += `- Estimated Hours: ${completedHours.toFixed(1)}h\n\n`;
    md += completedLastWeek.length ? formatTaskList(completedLastWeek) : '_No completed items recorded last week._\n';
    md += `\n---\n\n`;
    md += `## 🗓️ Current week's tasks (by urgency)\n\n`;
    md += `- Items: ${activeThisWeek.length}\n`;
    md += `- Estimated Hours: ${activeHours.toFixed(1)}h\n\n`;
    if (grouped.high.length) {
        md += `### 🔴 High Priority\n\n` + formatTaskList(grouped.high) + '\n';
    }
    if (grouped.normal.length) {
        md += `### 🟡 Normal Priority\n\n` + formatTaskList(grouped.normal) + '\n';
    }
    if (grouped.low.length) {
        md += `### 🟢 Low Priority\n\n` + formatTaskList(grouped.low) + '\n';
    }
    if (!grouped.high.length && !grouped.normal.length && !grouped.low.length) {
        md += `_No active tasks for this week._\n\n`;
    }
    md += `---\n\n`;
    md += `## 🔭 Next week's focus\n\n`;
    md += `_Fill in your top priorities for the coming week:_\n\n`;
    md += `- [ ] Priority 1\n`;
    md += `- [ ] Priority 2\n`;
    md += `- [ ] Priority 3\n\n`;
    md += `**Key deadlines:**\n`;
    md += `- TBD\n\n`;
    md += `**Risks/blockers:**\n`;
    md += `- TBD\n\n`;
    md += `---\n\n`;
    md += `## Task Details\n\n`;
    for (const t of [...completedLastWeek, ...activeThisWeek]) {
        md += `### ${t.title}\n`;
        md += `- Created: ${t.createdAt ? new Date(t.createdAt).toLocaleString() : 'N/A'}\n`;
        md += `- Deadline: ${t.deadline || 'None'}\n`;
        md += `- Estimate: ${t.estimateMinutes ? `${t.estimateMinutes} minutes` : 'Not set'}\n`;
        md += `- Source: ${t.permalink ? `[Slack](${t.permalink})` : 'N/A'}\n`;
        md += `- Status: ${t.completed ? '✅ Completed' : '⏳ Open'}\n\n`;
    }
    await writeFile(outfile, md, 'utf-8');
    console.log(`✅ Exported summary to ${outfile}`);
}
main().catch(err => {
    console.error('Failed to generate weekly summary:', err);
    process.exit(1);
});
//# sourceMappingURL=generate-weekly-summary.js.map