import { WebClient } from '@slack/web-api';
import { SlackMention } from './types.js';

export async function searchMentions(
  client: WebClient,
  userId: string,
  sinceDays: number
): Promise<SlackMention[]> {
  const sinceDate = new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000);
  const query = `<@${userId}> after:${sinceDate.toISOString().slice(0, 10)}`;

  console.log(`Searching for mentions with query: ${query}`);

  const mentions: SlackMention[] = [];
  let page = 1;
  const maxPages = 10;

  while (page <= maxPages) {
    const result = await client.search.messages({
      query,
      count: 100,
      page,
      sort: 'timestamp',
      sort_dir: 'asc',
    });

    if (!result.ok || !result.messages?.matches) {
      break;
    }

    const matches = result.messages.matches;
    
    for (const match of matches) {
      if (!match.text || !match.ts || !match.channel?.id) continue;

      const threadTs = (match as any).thread_ts || match.ts;
      let permalink = match.permalink || '';
      
      if (!permalink) {
        try {
          const permResult = await client.chat.getPermalink({
            channel: match.channel.id,
            message_ts: match.ts,
          });
          if (permResult.ok && permResult.permalink) {
            permalink = permResult.permalink;
          }
        } catch (error) {
          console.warn(`Could not fetch permalink for ${match.channel.id}-${match.ts}`);
        }
      }

      mentions.push({
        id: `${match.channel.id}-${match.ts}`,
        text: match.text,
        user: match.user || 'unknown',
        channel: match.channel.id,
        channelName: match.channel.name || match.channel.id,
        ts: match.ts,
        threadTs,
        permalink,
        timestamp: new Date(parseFloat(match.ts) * 1000),
      });
    }

    if (matches.length < 100) {
      break;
    }

    page++;
  }

  console.log(`Found ${mentions.length} mention(s)`);
  return mentions;
}

export async function getUserIdByEmail(
  client: WebClient,
  email: string
): Promise<string> {
  const result = await client.users.lookupByEmail({ email });
  
  if (!result.ok || !result.user?.id) {
    throw new Error(`Could not find user with email: ${email}`);
  }

  return result.user.id;
}

export async function postCompletion(
  client: WebClient,
  channel: string,
  threadTs: string,
  text: string
): Promise<void> {
  try {
    await client.chat.postMessage({
      channel,
      thread_ts: threadTs,
      text,
    });
    console.log(`✓ Posted completion notification to Slack`);
  } catch (error) {
    console.error(`Failed to post completion notification:`, error);
  }
}

export async function getUserName(
  client: WebClient,
  userId: string
): Promise<string> {
  try {
    const result = await client.users.info({ user: userId });
    if (result.ok && result.user) {
      return result.user.profile?.display_name || result.user.real_name || result.user.name || userId;
    }
  } catch (error) {
    console.warn(`Could not fetch user info for ${userId}`);
  }
  return userId;
}
