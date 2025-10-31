# Weekly Cron Job Setup

This script runs every Thursday at 6 PM to generate a weekly task summary from Slack mentions.

## Installation

1. **Build the project:**
   ```bash
   npm run build
   ```

2. **Load the launchd job:**
   ```bash
   cp com.sg-slack.weekly.plist ~/Library/LaunchAgents/
   launchctl load ~/Library/LaunchAgents/com.sg-slack.weekly.plist
   ```

3. **Verify it's loaded:**
   ```bash
   launchctl list | grep sg-slack
   ```

## Management

### Start the job
```bash
launchctl start com.sg-slack.weekly
```

### Stop the job
```bash
launchctl stop com.sg-slack.weekly
```

### Unload (disable) the job
```bash
launchctl unload ~/Library/LaunchAgents/com.sg-slack.weekly.plist
```

### Test immediately (manual run)
```bash
launchctl start com.sg-slack.weekly
```

## Schedule

- **Day:** Thursday
- **Time:** 6:00 PM (18:00)
- **Frequency:** Weekly

## Output Files

### Markdown Summary
Generated in `.cache/weekly-summary-YYYY-MM-DD.md` with:
- Task counts and priorities
- Estimated hours
- Deadline groupings
- Links to Slack messages

### Logs
- **Standard output:** `.cache/cron.log`
- **Errors:** `.cache/cron.error.log`

## Customization

Edit `com.sg-slack.weekly.plist` to change:
- **Day:** Change `<integer>4</integer>` (0=Sunday, 4=Thursday)
- **Hour:** Change `<integer>18</integer>` (24-hour format)
- **Minute:** Change `<integer>0</integer>`

After editing, reload:
```bash
launchctl unload ~/Library/LaunchAgents/com.sg-slack.weekly.plist
launchctl load ~/Library/LaunchAgents/com.sg-slack.weekly.plist
```

## Troubleshooting

### Check logs
```bash
tail -f .cache/cron.log
tail -f .cache/cron.error.log
```

### Verify 1Password CLI access
```bash
op whoami
```

If not signed in:
```bash
eval $(op signin)
```

### Rebuild after code changes
```bash
npm run build
launchctl unload ~/Library/LaunchAgents/com.sg-slack.weekly.plist
launchctl load ~/Library/LaunchAgents/com.sg-slack.weekly.plist
```
