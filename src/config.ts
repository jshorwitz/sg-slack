import 'dotenv/config';
import { Config } from './types.js';

export function loadConfig(): Config {
  const slackToken = process.env.SLACK_TOKEN;
  const slackUserId = process.env.SLACK_USER_ID;

  if (!slackToken) {
    throw new Error('SLACK_TOKEN is required. Set it in .env or use 1Password.');
  }

  if (!slackUserId) {
    throw new Error('SLACK_USER_ID is required. Set it in .env or use 1Password.');
  }

  return {
    slackToken,
    slackUserId,
    sinceDays: parseInt(process.env.SINCE_DAYS || '7', 10),
    dryRun: process.env.DRY_RUN === 'true',
    concurrency: parseInt(process.env.CONCURRENCY || '3', 10),
  };
}
