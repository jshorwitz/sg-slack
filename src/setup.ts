#!/usr/bin/env node
import { WebClient } from '@slack/web-api';
import * as readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';

const rl = readline.createInterface({ input, output });

async function main() {
  console.log('🔧 Slack Mentions to Things - Setup\n');
  console.log('This script will help you configure authentication for Sourcegraph Slack.\n');

  console.log('Step 1: Create a Slack App');
  console.log('─────────────────────────────────────────────────────────────');
  console.log('1. Go to https://api.slack.com/apps?new_app=1');
  console.log('2. Click "From scratch"');
  console.log('3. Name: "Mentions to Things" (or any name)');
  console.log('4. Select the Sourcegraph workspace');
  console.log('5. Click "Create App"\n');

  await rl.question('Press Enter when ready to continue...');

  console.log('\nStep 2: Configure OAuth & Permissions');
  console.log('─────────────────────────────────────────────────────────────');
  console.log('1. In your app settings, go to "OAuth & Permissions"');
  console.log('2. Scroll to "User Token Scopes"');
  console.log('3. Add these scopes:');
  console.log('   - search:read (required)');
  console.log('   - users:read.email (optional, for email lookup)');
  console.log('4. Scroll to top and click "Install to Workspace"');
  console.log('5. Click "Allow"\n');

  await rl.question('Press Enter when ready to continue...');

  console.log('\nStep 3: Get Your User OAuth Token');
  console.log('─────────────────────────────────────────────────────────────');
  console.log('1. You should now see "User OAuth Token" on the OAuth & Permissions page');
  console.log('2. It starts with "xoxp-"');
  console.log('3. Copy this token\n');

  const token = await rl.question('Paste your User OAuth Token here: ');

  if (!token.startsWith('xoxp-')) {
    console.error('❌ Error: User tokens should start with "xoxp-"');
    console.log('Please make sure you copied the User OAuth Token, not the Bot Token.');
    process.exit(1);
  }

  console.log('\n✓ Token format looks good!\n');

  const client = new WebClient(token);

  console.log('Testing token...');
  try {
    const authTest = await client.auth.test();
    console.log(`✓ Authenticated as: ${authTest.user} (${authTest.user_id})`);
    console.log(`✓ Team: ${authTest.team} (${authTest.team_id})\n`);

    const userId = authTest.user_id!;

    console.log('\n📋 Configuration Summary');
    console.log('─────────────────────────────────────────────────────────────');
    console.log('Add these to 1Password:\n');
    console.log('1. Create a new item in 1Password:');
    console.log('   - Title: "Sourcegraph Slack Token"');
    console.log('   - Vault: "Private" (or your preferred vault)\n');
    console.log('2. Add these fields:');
    console.log(`   - credential: ${token}`);
    console.log(`   - user_id: ${userId}\n`);
    
    console.log('3. Update .env.1password to reference your vault and item name.');
    console.log('   Current reference: op://Private/Sourcegraph Slack Token/credential\n');

    console.log('4. Test with 1Password CLI:');
    console.log('   op run --env-file=".env.1password" -- npm start\n');

    console.log('✅ Setup complete! You can now run the script.');
  } catch (error: any) {
    console.error('❌ Error testing token:', error.message);
    console.log('\nPlease verify:');
    console.log('- The token is correct');
    console.log('- You have the search:read scope');
    console.log('- The app is installed to the workspace');
    process.exit(1);
  }

  rl.close();
}

main().catch((error) => {
  console.error('Setup failed:', error);
  process.exit(1);
});
