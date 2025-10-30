# sg-slack

Automatically pull Slack mentions of `joel.horwitz@sourcegraph.com`, analyze them with Amp, and create actionable to-dos in Things on macOS.

## Features

- 🔍 Searches Slack for mentions using the Slack API
- 🤖 Analyzes each mention with Amp to extract actionable tasks
- ✅ Creates to-dos in Things with smart tags and context
- 🔐 Secure credential management with 1Password
- 💾 Tracks processed mentions to avoid duplicates

## Quick Start

### Prerequisites

- Node.js 18+
- [1Password CLI](https://developer.1password.com/docs/cli/get-started/)
- Things app for macOS
- Access to Sourcegraph Slack workspace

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
   - Title: `Sourcegraph Slack Token`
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

1. **Search**: Queries Slack for all mentions in the last N days (default: 7)
2. **Analyze**: Sends each mention to Amp for analysis
3. **Extract**: Amp identifies actionable tasks with titles, notes, and tags
4. **Create**: Opens Things URLs to create to-dos with context
5. **Track**: Saves processed message IDs to avoid duplicates

## Configuration

Edit `.env.1password` to change defaults:

```bash
SINCE_DAYS="7"        # How many days back to search
DRY_RUN="false"       # Set to "true" to preview
```

## Slack App Setup (Manual)

If you didn't use `npm run setup`:

1. Go to https://api.slack.com/apps?new_app=1
2. Create a new app in the Sourcegraph workspace
3. Add **User Token Scopes**:
   - `search:read` (required)
   - `users:read.email` (optional)
4. Install to workspace
5. Copy the User OAuth Token (starts with `xoxp-`)
6. Get your Slack user ID from your profile

## Project Structure

```
sg-slack/
├── src/
│   ├── index.ts       # Main orchestration
│   ├── setup.ts       # Interactive setup script
│   ├── slack.ts       # Slack API client
│   ├── amp.ts         # Amp analysis
│   ├── things.ts      # Things URL scheme
│   ├── state.ts       # Processed mentions cache
│   ├── config.ts      # Configuration loader
│   └── types.ts       # TypeScript types
├── .cache/
│   └── processed.json # Tracked message IDs
└── .env.1password     # 1Password secret references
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

## License

MIT
