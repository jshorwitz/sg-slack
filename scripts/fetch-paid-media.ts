#!/usr/bin/env node
import { exec } from 'child_process';
import { promisify } from 'util';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';

const execAsync = promisify(exec);

interface PlatformMetrics {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  cpc: number;
  cvr: number;
}

interface TrafficMetrics {
  sessions: number;
  users: number;
  pageviews: number;
  conversions: number;
  conversionRate: number;
  topSources: Array<{ source: string; sessions: number }>;
}

interface PaidMediaData {
  google: PlatformMetrics;
  reddit: PlatformMetrics;
  microsoft: PlatformMetrics;
  linkedin: PlatformMetrics;
  twitter: PlatformMetrics;
  total: PlatformMetrics;
  topCampaigns: string[];
  insights: string[];
  dateRange: string;
  traffic: {
    sourcegraph: TrafficMetrics;
    ampcode: TrafficMetrics;
  };
}

async function runCollector(script: string): Promise<PlatformMetrics> {
  const synterDir = '/Users/joelhorwitz/dev/synter/agents/google-python';
  
  try {
    const { stdout } = await execAsync(
      `cd "${synterDir}" && python3 ${script} --json`,
      { maxBuffer: 10 * 1024 * 1024 }
    );
    
    const jsonMatch = stdout.match(/__JSON_OUTPUT_START__([\s\S]*?)__JSON_OUTPUT_END__/);
    if (!jsonMatch) {
      console.warn(`No JSON output from ${script}`);
      return { spend: 0, impressions: 0, clicks: 0, conversions: 0, cpc: 0, cvr: 0 };
    }
    
    const json = JSON.parse(jsonMatch[1].trim());
    const spend = Number(json.spend || 0);
    const impressions = Number(json.impressions || 0);
    const clicks = Number(json.clicks || 0);
    const conversions = Number(json.conversions || 0);
    
    return {
      spend,
      impressions,
      clicks,
      conversions,
      cpc: clicks > 0 ? spend / clicks : 0,
      cvr: clicks > 0 ? (conversions / clicks) * 100 : 0
    };
  } catch (error) {
    console.error(`Error running ${script}:`, error);
    return { spend: 0, impressions: 0, clicks: 0, conversions: 0, cpc: 0, cvr: 0 };
  }
}

async function pullRedditData(): Promise<PlatformMetrics> {
  console.log('🔴 Pulling Reddit Ads data...');
  return await runCollector('pull_reddit_week_performance.py');
}

async function pullGoogleAdsData(): Promise<PlatformMetrics> {
  console.log('🟢 Pulling Google Ads data...');
  
  try {
    const { stdout } = await execAsync(
      'cd /Users/joelhorwitz/dev/synter && python3 campaign_performance_report.py',
      { maxBuffer: 10 * 1024 * 1024 }
    );
    
    // Parse Google Ads total line
    const googleMatch = stdout.match(/GOOGLE ADS TOTAL\s+\$\s*([\d,\.]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)/);
    
    if (googleMatch) {
      const spend = parseFloat(googleMatch[1].replace(/,/g, ''));
      const impressions = parseInt(googleMatch[2].replace(/,/g, ''));
      const clicks = parseInt(googleMatch[3].replace(/,/g, ''));
      const conversions = parseInt(googleMatch[4].replace(/,/g, ''));
      
      return {
        spend,
        impressions,
        clicks,
        conversions,
        cpc: clicks > 0 ? spend / clicks : 0,
        cvr: clicks > 0 ? (conversions / clicks) * 100 : 0
      };
    }
    
    return { spend: 0, impressions: 0, clicks: 0, conversions: 0, cpc: 0, cvr: 0 };
  } catch (error) {
    console.error('Error pulling Google Ads data:', error);
    return { spend: 0, impressions: 0, clicks: 0, conversions: 0, cpc: 0, cvr: 0 };
  }
}

async function pullMicrosoftAdsData(): Promise<PlatformMetrics> {
  console.log('🔵 Pulling Microsoft Ads data...');
  // TODO: Implement Microsoft Ads data pull using synter scripts
  return { spend: 0, impressions: 0, clicks: 0, conversions: 0, cpc: 0, cvr: 0 };
}

async function pullLinkedInData(): Promise<PlatformMetrics> {
  console.log('💼 Pulling LinkedIn Ads data...');
  // TODO: Implement LinkedIn data pull using synter scripts
  return { spend: 0, impressions: 0, clicks: 0, conversions: 0, cpc: 0, cvr: 0 };
}

async function pullTwitterData(): Promise<PlatformMetrics> {
  console.log('🐦 Pulling X.com Ads data...');
  // TODO: Implement Twitter data pull using synter scripts
  return { spend: 0, impressions: 0, clicks: 0, conversions: 0, cpc: 0, cvr: 0 };
}

async function pullGA4Data(): Promise<TrafficMetrics> {
  console.log('📊 Pulling Google Analytics 4 data (sourcegraph.com)...');
  
  try {
    const { stdout } = await execAsync(
      'cd /Users/joelhorwitz/dev/synter/agents/google-python && python3 ../../pull_ga4_conversions.py'
    );
    
    // Parse the 7-day trend table
    const trendLines = stdout.match(/2025-\d{2}-\d{2}\s+([\d,]+)\s+([\d,]+)\s+[\d.]+%/g);
    
    let totalSessions = 0;
    let totalConversions = 0;
    
    if (trendLines) {
      trendLines.forEach(line => {
        const match = line.match(/2025-\d{2}-\d{2}\s+([\d,]+)\s+([\d,]+)/);
        if (match) {
          totalConversions += parseInt(match[1].replace(/,/g, ''));
          totalSessions += parseInt(match[2].replace(/,/g, ''));
        }
      });
    }
    
    const cvr = totalSessions > 0 ? (totalConversions / totalSessions) * 100 : 0;
    
    // Parse top sources
    const topSources: Array<{ source: string; sessions: number }> = [];
    const sourceMatches = stdout.matchAll(/^([a-z.\-()]+)\s+(cpc|organic|referral|\(none\)|\(not set\))\s+([\d,]+)/gm);
    
    for (const match of sourceMatches) {
      const source = `${match[1]} / ${match[2]}`;
      const sessions = parseInt(match[3].replace(/,/g, ''));
      topSources.push({ source, sessions });
      if (topSources.length >= 5) break;
    }
    
    // Parse traffic summary
    const usersMatch = stdout.match(/Total Users:\s+([\d,]+)/);
    const sessionsAltMatch = stdout.match(/Total Sessions:\s+([\d,]+)/);
    const pageviewsMatch = stdout.match(/Total Pageviews:\s+([\d,]+)/);
    
    const users = usersMatch ? parseInt(usersMatch[1].replace(/,/g, '')) : 0;
    const sessionsAlt = sessionsAltMatch ? parseInt(sessionsAltMatch[1].replace(/,/g, '')) : totalSessions;
    const pageviews = pageviewsMatch ? parseInt(pageviewsMatch[1].replace(/,/g, '')) : 0;
    
    return {
      sessions: sessionsAlt,
      users,
      pageviews,
      conversions: totalConversions,
      conversionRate: cvr,
      topSources
    };
  } catch (error) {
    console.error('Error pulling GA4 data:', error);
    return {
      sessions: 0,
      users: 0,
      pageviews: 0,
      conversions: 0,
      conversionRate: 0,
      topSources: []
    };
  }
}

async function pullPostHogData(): Promise<TrafficMetrics> {
  console.log('📈 Pulling PostHog data (ampcode.com)...');
  
  try {
    // Read PostHog API key from synter .env.secrets
    const { stdout: apiKeyOut } = await execAsync(
      'grep POSTHOG_API_KEY /Users/joelhorwitz/dev/synter/.env.secrets | cut -d= -f2'
    );
    const apiKey = apiKeyOut.trim();
    
    const { stdout } = await execAsync(
      `cd /Users/joelhorwitz/dev/sg-slack/scripts && ` +
      `POSTHOG_PROJECT_ID=176241 ` +
      `POSTHOG_HOST=https://us.posthog.com ` +
      `POSTHOG_API_KEY="${apiKey}" ` +
      `python3 posthog_weekly_report.py`
    );
    
    // Parse PostHog 7-day output
    const pageviewMatch = stdout.match(/Pageviews:\s+(\d+)/);
    const visitorMatch = stdout.match(/Unique visitors:\s+(\d+)/);
    
    const pageviews = pageviewMatch ? parseInt(pageviewMatch[1]) : 0;
    const users = visitorMatch ? parseInt(visitorMatch[1]) : 0;
    
    // Parse top sources
    const topSources: Array<{ source: string; sessions: number }> = [];
    const sourceMatches = stdout.matchAll(/\s+([^\s:]+\s+\/\s+[^\s:]+):\s+(\d+)\s+pageviews/g);
    
    for (const match of sourceMatches) {
      const source = match[1];
      const sessions = parseInt(match[2]);
      topSources.push({ source, sessions });
      if (topSources.length >= 5) break;
    }
    
    return {
      sessions: users, // Use unique visitors as sessions proxy
      users,
      pageviews,
      conversions: 0, // Not tracked in current PostHog output
      conversionRate: 0,
      topSources
    };
  } catch (error) {
    console.error('Error pulling PostHog data:', error);
    return {
      sessions: 0,
      users: 0,
      pageviews: 0,
      conversions: 0,
      conversionRate: 0,
      topSources: []
    };
  }
}

function calculateTotal(platforms: PlatformMetrics[]): PlatformMetrics {
  const total = platforms.reduce((acc, platform) => ({
    spend: acc.spend + platform.spend,
    impressions: acc.impressions + platform.impressions,
    clicks: acc.clicks + platform.clicks,
    conversions: acc.conversions + platform.conversions,
    cpc: 0,
    cvr: 0
  }), { spend: 0, impressions: 0, clicks: 0, conversions: 0, cpc: 0, cvr: 0 });
  
  total.cpc = total.clicks > 0 ? total.spend / total.clicks : 0;
  total.cvr = total.clicks > 0 ? (total.conversions / total.clicks) * 100 : 0;
  
  return total;
}

async function main() {
  console.log('📊 Fetching paid media performance data...\n');
  
  const [google, reddit, microsoft, linkedin, twitter, ga4Traffic, posthogTraffic] = await Promise.all([
    pullGoogleAdsData(),
    pullRedditData(),
    pullMicrosoftAdsData(),
    pullLinkedInData(),
    pullTwitterData(),
    pullGA4Data(),
    pullPostHogData()
  ]);
  
  const total = calculateTotal([google, reddit, microsoft, linkedin, twitter]);
  
  const now = new Date();
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 7);
  
  const data: PaidMediaData = {
    google,
    reddit,
    microsoft,
    linkedin,
    twitter,
    total,
    topCampaigns: [
      'TBD - Manual review needed',
      'TBD - Manual review needed',
      'TBD - Manual review needed'
    ],
    insights: [
      'TBD - Analyze performance trends',
      'TBD - Compare week-over-week'
    ],
    dateRange: `${weekAgo.toLocaleDateString()} - ${now.toLocaleDateString()}`,
    traffic: {
      sourcegraph: ga4Traffic,
      ampcode: posthogTraffic
    }
  };
  
  await mkdir('.cache', { recursive: true });
  await writeFile(
    join('.cache', 'paid-media-data.json'),
    JSON.stringify(data, null, 2),
    'utf-8'
  );
  
  console.log('\n✅ Paid media data saved to .cache/paid-media-data.json');
  console.log(`\n📊 Summary:`);
  console.log(`   Total Spend: $${total.spend.toFixed(2)}`);
  console.log(`   Total Impressions: ${total.impressions.toLocaleString()}`);
  console.log(`   Total Clicks: ${total.clicks.toLocaleString()}`);
  console.log(`   Total Conversions: ${total.conversions}`);
  console.log(`   Overall CPC: $${total.cpc.toFixed(2)}`);
  console.log(`   Overall CVR: ${total.cvr.toFixed(2)}%`);
}

main().catch(err => {
  console.error('Failed to fetch paid media data:', err);
  process.exit(1);
});
