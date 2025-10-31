#!/bin/bash

# Script to run synter data collection scripts with proper environment
SYNTER_DIR="/Users/joelhorwitz/dev/synter"
OUTPUT_DIR="/Users/joelhorwitz/dev/sg-slack/.cache"

echo "📊 Running synter data collection scripts..."
echo ""

# Load environment variables from synter
cd "$SYNTER_DIR"

# Set PostHog environment variables
export POSTHOG_PROJECT_ID=170562
export POSTHOG_HOST=https://us.posthog.com

# Check if we have the API key
if [ -f .env.secrets ]; then
    export $(grep POSTHOG_API_KEY .env.secrets | xargs)
fi

echo "🔴 Running PostHog report for ampcode.com..."
python3 posthog_ampcode_report.py > "$OUTPUT_DIR/posthog-report.txt" 2>&1
echo "✓ PostHog report complete"

echo ""
echo "📊 Running Google Analytics 4 report for sourcegraph.com..."
cd agents/google-python
python3 ../../pull_ga4_conversions.py > "$OUTPUT_DIR/ga4-report.txt" 2>&1
echo "✓ GA4 report complete"

echo ""
echo "🔴 Running Reddit Ads performance..."
python3 pull_reddit_week_performance.py > "$OUTPUT_DIR/reddit-performance.txt" 2>&1
echo "✓ Reddit Ads report complete"

echo ""
echo "✅ All data collection complete"
echo "Reports saved to: $OUTPUT_DIR"
