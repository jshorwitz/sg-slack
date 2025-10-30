# TODO

## Setup
- [ ] Initialize npm project with TypeScript
- [ ] Install dependencies (@slack/web-api, @sourcegraph/amp-sdk, dotenv)
- [ ] Set up TypeScript configuration
- [ ] Create .gitignore
- [ ] Set up 1Password CLI integration
- [ ] Create 1Password item for Slack credentials
- [ ] Store SLACK_TOKEN in 1Password
- [ ] Store SLACK_USER_ID in 1Password

## Slack Integration
- [ ] Create Slack app in Sourcegraph workspace
- [ ] Configure OAuth with search:read scope
- [ ] Get user token (xoxp-...)
- [ ] Find Slack user ID for joel.horwitz@sourcegraph.com
- [ ] Implement searchMentions function
- [ ] Add pagination support for search results
- [ ] Add rate limiting/retry logic

## Amp Integration
- [ ] Set up Amp SDK
- [ ] Design prompt for mention analysis
- [ ] Implement analyzeMention function
- [ ] Validate JSON schema from Amp responses
- [ ] Handle analysis errors gracefully

## Things Integration
- [ ] Implement buildThingsURL function
- [ ] Implement createThing function
- [ ] Test Things URL scheme with sample data
- [ ] Add proper URL encoding
- [ ] Set up default tags (Slack, Mention, channel)

## State Management
- [ ] Create .cache directory structure
- [ ] Implement loadState function
- [ ] Implement saveState function
- [ ] Add message deduplication logic

## Main Orchestration
- [ ] Build main workflow in index.ts
- [ ] Add logging
- [ ] Implement dry-run mode
- [ ] Add error handling
- [ ] Create summary report

## Testing & Polish
- [ ] Test with real Slack mentions
- [ ] Test dry-run mode
- [ ] Verify Things tasks are created correctly
- [ ] Add README with setup instructions
- [ ] Document environment variables
- [ ] Test pagination edge cases

## Optional Enhancements
- [ ] Add scheduling (launchd or cron)
- [ ] Support thread context enrichment
- [ ] Add filtering options
- [ ] Create GitHub Actions workflow
