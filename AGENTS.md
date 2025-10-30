# sg-slack

A Node.js script that pulls Slack mentions of joel.horwitz@sourcegraph.com, analyzes them with Amp, and creates to-dos in Things on macOS.

## Architecture

1. **Slack Integration**: Uses `search.messages` API to find all mentions
2. **Amp Analysis**: Uses Amp SDK to analyze mentions and extract actionable tasks
3. **Things Integration**: Uses Things URL scheme to create to-dos

## Commands

```bash
# Install dependencies
npm install

# Run the script (with 1Password)
op run --env-file=".env.1password" -- npm start

# Dry run (preview without creating tasks)
op run --env-file=".env.1password" -- npm run dry-run

# Development with watch mode
op run --env-file=".env.1password" -- npm run dev
```

## Environment Variables

Secrets are stored in 1Password. Use the 1Password CLI to inject them:

```bash
# Run with 1Password
op run --env-file=".env.1password" -- npm start

# Or load into current shell
eval $(op signin)
op inject -i .env.1password -o .env
```

Required variables:
- `SLACK_TOKEN` - User token (xoxp-...) with `search:read` scope
- `SLACK_USER_ID` - Your Slack member ID (e.g., U12345678)
- `SINCE_DAYS` - How many days back to search (default: 7)
- `DRY_RUN` - Set to "true" to preview without creating tasks

## Tech Stack

- Node.js 18+
- TypeScript
- @slack/web-api
- @sourcegraph/amp-sdk
- Things URL scheme

## Code Style

- Use TypeScript with strict mode
- Async/await for async operations
- Functional approach where possible
- Descriptive variable names

## Project Structure

```
sg-slack/
├── src/
│   ├── index.ts       # Main orchestration
│   ├── slack.ts       # Slack API interactions
│   ├── amp.ts         # Amp SDK integration
│   ├── things.ts      # Things URL scheme
│   └── state.ts       # Track processed messages
├── .cache/
│   └── processed.json # Processed message IDs
└── .env               # Environment variables
```

## Notes

- Slack search results are limited to what the user can access
- Things must be installed on macOS
- State is cached in `.cache/processed.json` to avoid duplicates
- Rate limiting is handled with exponential backoff
