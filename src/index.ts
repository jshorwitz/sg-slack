#!/usr/bin/env node
import { WebClient } from '@slack/web-api';
import { loadConfig } from './config.js';
import { searchMentions, postCompletion, getUserName } from './slack.js';
import { analyzeMention } from './amp.js';
import { createThing } from './things.js';
import { loadState, saveState, addTrackedTask, updateTrackedTask, listPendingTrackedTasks } from './state.js';
import { findTodosByPermalink } from './things-bridge.js';
import { scheduleBlock } from './calendar.js';
import { formatYMD, nextWeekDate, normalizeEstimateMinutes, computeDeadline } from './schedule.js';
import { exportMarkdown } from './markdown.js';

async function main() {
  console.log('🚀 Starting Slack mentions to Things sync...\n');

  const config = loadConfig();
  const client = new WebClient(config.slackToken);
  const state = await loadState();
  
  const calendarEnabled = process.env.CALENDAR_ENABLED === 'true';
  const calendarName = process.env.CALENDAR_NAME || 'Calendar';
  const vipUsers = (process.env.VIP_USERS || '').split(',').map(u => u.trim()).filter(Boolean);

  console.log(`Mode: ${config.dryRun ? 'DRY RUN' : 'LIVE'}`);
  console.log(`Calendar: ${calendarEnabled ? 'ENABLED' : 'DISABLED'}`);
  console.log(`VIPs: ${vipUsers.length > 0 ? vipUsers.join(', ') : 'None'}`);
  console.log(`Looking back: ${config.sinceDays} days\n`);
  
  console.log('📋 Checking for completed tasks...\n');
  const pendingTasks = listPendingTrackedTasks(state);
  
  for (const task of pendingTasks) {
    try {
      const todos = await findTodosByPermalink(task.permalink);
      const completedTodo = todos.find(t => t.status === 'completed');
      
      if (completedTodo) {
        const estimateText = task.estimateMinutes ? ` (est. ${task.estimateMinutes}m)` : '';
        const completionText = `✅ Completed: ${task.title}${estimateText}`;
        
        if (!config.dryRun) {
          await postCompletion(client, task.channel, task.threadTs, completionText);
          await new Promise(resolve => setTimeout(resolve, 500));
        } else {
          console.log(`[DRY RUN] Would post: ${completionText}`);
        }
        
        updateTrackedTask(state, t => t.permalink === task.permalink, {
          slackNotified: true,
          completed: true
        });
      }
    } catch (error) {
      console.error(`Error checking task completion for ${task.title}:`, error);
    }
  }

  console.log(`Mode: ${config.dryRun ? 'DRY RUN' : 'LIVE'}`);
  console.log(`Looking back: ${config.sinceDays} days\n`);

  const mentions = await searchMentions(
    client,
    config.slackUserId,
    config.sinceDays
  );

  const newMentions = mentions.filter((m) => !state.processed.includes(m.id));
  console.log(`New mentions to process: ${newMentions.length}\n`);

  if (newMentions.length === 0) {
    console.log('✨ All caught up!');
    return;
  }

  let totalTasks = 0;

  for (const mention of newMentions) {
    console.log(`\n📧 Processing: ${mention.channelName} (${mention.timestamp.toLocaleString()})`);
    console.log(`   "${mention.text.slice(0, 100)}${mention.text.length > 100 ? '...' : ''}"`);

    try {
      const userName = await getUserName(client, mention.user);
      const isVIP = vipUsers.includes(mention.user);
      
      if (isVIP) {
        console.log(`   ⭐ VIP message from ${userName}`);
      }
      
      const analysis = await analyzeMention(mention, userName, isVIP);

      if (analysis.tasks.length === 0) {
        console.log('   ℹ️  No actionable tasks found');
      } else {
        console.log(`   📝 Found ${analysis.tasks.length} task(s)`);
        
        for (const task of analysis.tasks) {
          const completedInState = state.tasks?.find(
            t => t.permalink === mention.permalink && t.completed === true
          );
          
          if (completedInState) {
            console.log(`   ⏭️  Skipping "${task.title}" - already completed`);
            continue;
          }
          
          const existingTodos = await findTodosByPermalink(mention.permalink);
          
          if (existingTodos.length > 0) {
            console.log(`   ⏭️  Skipping "${task.title}" - already exists in Things`);
            continue;
          }
          
          await createThing(task, mention, config.dryRun);
          totalTasks++;
          
          const estimate = normalizeEstimateMinutes(task.estimateMinutes);
          const when = formatYMD(mention.timestamp);
          const deadline = computeDeadline(mention.timestamp, task.urgency, task.deadline);
          
          let calendarEventId = '';
          if (calendarEnabled && !config.dryRun) {
            try {
              const targetDate = nextWeekDate(mention.timestamp);
              const dateStr = formatYMD(targetDate);
              
              calendarEventId = await scheduleBlock({
                title: task.title,
                date: dateStr,
                durationMinutes: estimate || 25,
                notes: `Slack: ${mention.permalink}`,
                calendarName
              });
            } catch (error) {
              console.error(`   Failed to create calendar event:`, error);
            }
          }
          
          addTrackedTask(state, {
            mentionId: mention.id,
            channel: mention.channel,
            ts: mention.ts,
            threadTs: mention.threadTs || mention.ts,
            permalink: mention.permalink,
            title: task.title,
            createdAt: new Date().toISOString(),
            when,
            deadline,
            estimateMinutes: estimate,
            calendarEventId: calendarEventId || undefined,
            completed: false,
            slackNotified: false
          });
        }
      }

      state.processed.push(mention.id);
    } catch (error) {
      console.error(`   ❌ Error processing mention:`, error);
    }
  }

  await saveState(state);

  console.log(`\n✅ Done! Created ${totalTasks} task(s) from ${newMentions.length} mention(s)`);
  
  if (state.tasks && state.tasks.length > 0) {
    const recentTasks = state.tasks.filter(t => {
      const createdDate = new Date(t.createdAt);
      const daysAgo = (Date.now() - createdDate.getTime()) / (1000 * 60 * 60 * 24);
      return daysAgo <= config.sinceDays;
    });
    
    if (recentTasks.length > 0) {
      await exportMarkdown(recentTasks);
    }
  }
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
