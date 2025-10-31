# sg-slack

A Node.js script that pulls Slack mentions of joel.horwitz@sourcegraph.com, analyzes them with Amp, creates to-dos in Things on macOS, and generates weekly executive summaries.

## Architecture

1. **Slack Integration**: Uses `search.messages` API to find all mentions
2. **Amp Analysis**: Uses Amp SDK to analyze mentions and extract actionable tasks
3. **Things Integration**: Uses Things URL scheme to create to-dos and track completion
4. **Calendar Integration**: Optional calendar blocking for tasks
5. **Weekly Summary**: Generates markdown executive summaries from tracked tasks

## Commands

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Run the script (with 1Password)
op run --env-file=".env.1password" -- npm start

# Dry run (preview without creating tasks)
op run --env-file=".env.1password" -- npm run dry-run

# Development with watch mode
op run --env-file=".env.1password" -- npm run dev

# Generate weekly summary (standalone)
node dist/scripts/generate-weekly-summary.js
```

## Weekly Cron Job

Runs every **Thursday at 6 PM** via launchd to generate weekly summaries.

See [CRON_SETUP.md](CRON_SETUP.md) for installation and management.

## Environment Variables

Secrets are stored in 1Password. Use the 1Password CLI to inject them:

```bash
op run --env-file=".env.1password" -- npm start
```

Required variables:
- `SLACK_TOKEN` - User token (xoxp-...) with `search:read` scope
- `SLACK_USER_ID` - Your Slack member ID (e.g., U12345678)
- `SINCE_DAYS` - How many days back to search (default: 7)
- `DRY_RUN` - Set to "true" to preview without creating tasks
- `CALENDAR_ENABLED` - Set to "true" to create calendar blocks
- `CALENDAR_NAME` - Calendar name for blocking time
- `VIP_USERS` - Comma-separated Slack user IDs for high-priority messages

## Tech Stack

- Node.js 18+
- TypeScript with ESM modules
- @slack/web-api
- @sourcegraph/amp-sdk
- Things URL scheme (macOS)
- AppleScript for Things integration

## Code Style

- Use TypeScript with strict mode
- Async/await for async operations
- Functional approach where possible
- ESM imports (`.js` extensions in imports)
- Descriptive variable names
- No comments unless code is complex

## Project Structure

```
sg-slack/
├── src/
│   ├── index.ts           # Main orchestration
│   ├── slack.ts           # Slack API interactions
│   ├── amp.ts             # Amp SDK integration
│   ├── things.ts          # Things URL scheme
│   ├── things-bridge.ts   # Things AppleScript queries
│   ├── state.ts           # Track processed messages
│   ├── calendar.ts        # Calendar blocking
│   ├── schedule.ts        # Scheduling utilities
│   ├── markdown.ts        # Markdown export
│   ├── config.ts          # Configuration loading
│   └── types.ts           # TypeScript types
├── scripts/
│   └── generate-weekly-summary.ts  # Standalone summary generator
├── .cache/
│   ├── processed.json              # State file
│   ├── weekly-summary-*.md         # Generated summaries
│   ├── cron.log                    # Cron stdout
│   └── cron.error.log              # Cron stderr
├── com.sg-slack.weekly.plist       # launchd configuration
├── CRON_SETUP.md                   # Cron job documentation
├── AGENTS.md                       # This file
└── README.md                       # User-facing documentation
```

## Features

### Task Creation
- Analyzes Slack mentions with Amp
- Creates tasks in Things with:
  - Title and notes
  - Smart scheduling based on urgency (GTD principles):
    - **High urgency**: Scheduled for Today
    - **Normal urgency**: Scheduled for Tomorrow
    - **Low urgency**: Scheduled for next Monday (Upcoming)
  - Deadline based on urgency (high = tomorrow, normal/low = 7 days)
  - Time estimates
  - Urgency tagging
  - Permalink to Slack message

### Task Tracking
- Monitors Things for task completion
- Posts completion notifications back to Slack threads
- Deduplicates tasks by Slack permalink
- Tracks estimates and calendar events

### Weekly Summaries
- Exports markdown summaries with:
  - Completed tasks from last week
  - Current week's tasks by priority (High/Normal/Low)
  - Placeholder for next week's focus
  - Task details with Slack links
  - Hour estimates

### Calendar Integration
- Schedules focused work blocks
- Defaults to next week
- Uses task estimates for duration
- Links back to Slack in calendar notes

## Testing

Look for test files in the codebase to determine the testing approach. No specific test framework is configured yet.

## Paid Media Data Integration

The weekly summary automatically pulls performance data from the synter project:

- **Reddit Ads**: `~/dev/synter/agents/google-python/pull_reddit_week_performance.py`
- **Google Ads**: Using Google Ads API (credentials in synter/.env)
- **Microsoft Ads**: Using Bing Ads API (credentials in synter/.env)
- **LinkedIn Ads**: Using LinkedIn Marketing API (credentials in synter/.env)
- **X.com Ads**: Using Twitter Ads API (credentials in synter/.env)
- **GA4 (sourcegraph.com)**: `~/dev/synter/pull_ga4_conversions.py`
- **PostHog (ampcode.com)**: `~/dev/synter/posthog_ampcode_report.py`

Data is fetched automatically when running `generate-weekly-summary.ts` and stored in `.cache/paid-media-data.json`.

## Notes

- Slack search results are limited to what the user can access
- Things must be installed on macOS
- State is cached in `.cache/processed.json` to avoid duplicates
- Rate limiting is handled with exponential backoff
- Weekly summaries group tasks by deadline proximity and include paid media performance
- Completion tracking relies on Things permalink matching
- Paid media data requires synter project credentials to be configured
