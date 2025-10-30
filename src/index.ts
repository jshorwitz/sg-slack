#!/usr/bin/env node
import { WebClient } from '@slack/web-api';
import { loadConfig } from './config.js';
import { searchMentions } from './slack.js';
import { analyzeMention } from './amp.js';
import { createThing } from './things.js';
import { loadState, saveState } from './state.js';

async function main() {
  console.log('🚀 Starting Slack mentions to Things sync...\n');

  const config = loadConfig();
  const client = new WebClient(config.slackToken);
  const state = await loadState();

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
      const analysis = await analyzeMention(mention);

      if (analysis.tasks.length === 0) {
        console.log('   ℹ️  No actionable tasks found');
      } else {
        console.log(`   📝 Found ${analysis.tasks.length} task(s)`);
        
        for (const task of analysis.tasks) {
          await createThing(task, mention, config.dryRun);
          totalTasks++;
        }
      }

      state.processed.push(mention.id);
    } catch (error) {
      console.error(`   ❌ Error processing mention:`, error);
    }
  }

  await saveState(state);

  console.log(`\n✅ Done! Created ${totalTasks} task(s) from ${newMentions.length} mention(s)`);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
