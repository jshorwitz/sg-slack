# sg-slack

Automatically pull your Slack mentions, analyze them with Amp, and create actionable to-dos in Things on macOS.

## Features

- 🔍 Searches Slack for mentions using the Slack API with full permalink and thread tracking
- 🤖 Analyzes each mention with Amp to extract actionable tasks, time estimates, and urgency
- ✅ Creates to-dos in Things with cleaned text, smart tags, organized by urgency following GTD principles
- 📋 **Smart scheduling**:
  - High urgency → Today
  - Normal urgency → Tomorrow
  - Low urgency → Next Monday (Upcoming)
- ⏰ Automatically sets deadlines based on urgency (high = tomorrow, normal/low = 7 days)
- 📅 Optional calendar integration to block time for tasks
- ✅ Detects completed tasks in Things and posts confirmations back to Slack threads
- 🔐 Secure credential management with 1Password
- 💾 Tracks processed mentions and task completions to avoid duplicates

## Quick Start

### Prerequisites

- Node.js 18+
- [1Password CLI](https://developer.1password.com/docs/cli/get-started/)
- Things app for macOS
- Slack workspace with admin access to create apps

### Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Run the interactive setup script:**
   ```bash
   npm run setup
   ```
   
   This will guide you through:
   - Creating a Slack app
   - Configuring OAuth scopes
   - Getting your user token
   - Finding your Slack user ID

3. **Store credentials in 1Password:**
   
   Create a new item in 1Password:
   - Title: `sg-slack Credentials` (or your preferred name)
   - Vault: `Private` (or your preferred vault)
   - Fields:
     - `credential`: Your Slack user token (xoxp-...)
     - `user_id`: Your Slack user ID (U...)

4. **Update `.env.1password`** if your vault/item names differ from defaults.

### Usage

Run with 1Password to inject secrets:

```bash
# Normal run
op run --env-file=".env.1password" -- npm start

# Dry run (preview without creating tasks)
op run --env-file=".env.1password" -- npm run dry-run

# Development mode with auto-reload
op run --env-file=".env.1password" -- npm run dev
```

## How It Works

1. **Check Completions**: Scans Things for completed tasks and posts confirmations to Slack
2. **Search**: Queries Slack for all mentions in the last N days (default: 7) with permalinks
3. **Analyze**: Sends each mention to Amp for deep analysis including urgency and time estimates
4. **Clean**: Removes Slack markup and creates clear, readable task titles
5. **Schedule**: Applies GTD principles - high urgency to Today, normal to Tomorrow, low to next Monday
6. **Create Things Task**: Opens Things URLs to create to-dos with enhanced context
7. **Block Calendar**: Optionally creates calendar events next week to block time for the task
8. **Track**: Saves processed messages and tracks tasks for completion notifications

## Configuration

Edit `.env.1password` to change defaults:

```bash
SINCE_DAYS="7"                      # How many days back to search
DRY_RUN="false"                     # Set to "true" to preview
CALENDAR_ENABLED="true"             # Enable/disable calendar time blocking
CALENDAR_NAME="your.email@example.com"  # macOS Calendar name to use
WORK_START_HOUR="10"                # Start time for calendar blocks (24hr)
WORK_END_HOUR="16"                  # End time for calendar blocks (24hr)
VIP_USERS=""                        # Comma-separated Slack user IDs for high-priority mentions
```

### Calendar Integration

When `CALENDAR_ENABLED=true`, the script will:
- Create calendar events in macOS Calendar for each task
- Schedule events for the following week after the mention date
- Use time estimates from Amp to set event duration
- Place events sequentially to avoid self-collisions
- Add Slack permalink in event notes

**Requirements:**
- macOS Calendar app
- Grant AppleScript permissions when prompted
- Specify the correct calendar name in `CALENDAR_NAME`

## Slack App Setup (Manual)

If you didn't use `npm run setup`:

1. Go to https://api.slack.com/apps?new_app=1
2. Create a new app in your Slack workspace
3. Add **User Token Scopes** under "OAuth & Permissions":
   - `search:read` (required) - Search Slack messages
   - `users:read.email` (optional) - Resolve user emails to IDs
4. Install the app to your workspace
5. Copy the **User OAuth Token** (starts with `xoxp-`)
6. Get your Slack user ID:
   - Click your profile in Slack
   - Click "More" → "Copy member ID"
   - Or use the Slack API: `https://slack.com/api/users.profile.get`

## Project Structure

```
sg-slack/
├── src/
│   ├── index.ts           # Main orchestration & completion checking
│   ├── setup.ts           # Interactive setup script
│   ├── slack.ts           # Slack API client (search & notifications)
│   ├── amp.ts             # Amp analysis with urgency & estimates
│   ├── things.ts          # Things URL scheme integration
│   ├── things-bridge.ts   # AppleScript bridge for completion detection
│   ├── calendar.ts        # macOS Calendar integration
│   ├── text.ts            # Slack text cleanup utilities
│   ├── schedule.ts        # Date/time scheduling logic
│   ├── state.ts           # State management & task tracking
│   ├── config.ts          # Configuration loader
│   └── types.ts           # TypeScript types
├── .cache/
│   └── processed.json     # Tracked messages & tasks
└── .env.1password         # 1Password secret references
```

## Scheduling (Optional)

To run automatically, create a launchd job:

```bash
# ~/Library/LaunchAgents/com.sg-slack.plist
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.sg-slack</string>
    <key>ProgramArguments</key>
    <array>
        <string>/usr/local/bin/op</string>
        <string>run</string>
        <string>--env-file=/Users/joelhorwitz/dev/sg-slack/.env.1password</string>
        <string>--</string>
        <string>/usr/local/bin/npm</string>
        <string>start</string>
    </array>
    <key>WorkingDirectory</key>
    <string>/Users/joelhorwitz/dev/sg-slack</string>
    <key>StartInterval</key>
    <integer>3600</integer>
</dict>
</plist>
```

Load it:
```bash
launchctl load ~/Library/LaunchAgents/com.sg-slack.plist
```

**Note:** Update paths in the plist to match your system (replace `/Users/joelhorwitz` with your actual home directory).

## Troubleshooting

**"SLACK_TOKEN is required"**
- Make sure 1Password CLI is installed and authenticated
- Check that `.env.1password` references exist in 1Password

**"search:read scope required"**
- Your Slack app needs the `search:read` user scope
- Reinstall the app after adding the scope

**No mentions found**
- Verify your `SLACK_USER_ID` is correct
- Check that you've been mentioned in the time window
- You can only see mentions in channels you have access to

**Things tasks not created**
- Make sure Things app is installed
- Try opening a test URL manually: `open "things:///add?title=Test"`

**Calendar events not created**
- Ensure macOS Calendar app is installed
- Grant AppleScript permissions to Terminal/your shell
- Check `CALENDAR_NAME` matches your actual calendar name
- Try running `osascript -e 'tell application "Calendar" to get name of calendars'` to list calendars

**Completion notifications not working**
- Things must be running and accessible
- Grant AppleScript permissions when prompted
- Check that `.cache/processed.json` contains tracked tasks

## License

MIT
