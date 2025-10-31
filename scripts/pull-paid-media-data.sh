#!/bin/bash

# Pull paid media data from synter scripts
# This script runs the synter Python scripts to get weekly performance data

SYNTER_DIR="/Users/joelhorwitz/dev/synter/agents/google-python"
OUTPUT_DIR="/Users/joelhorwitz/dev/sg-slack/.cache"

mkdir -p "$OUTPUT_DIR"

echo "📊 Pulling paid media performance data..."
echo ""

# Pull Reddit Ads data
echo "🔴 Pulling Reddit Ads data..."
cd "$SYNTER_DIR" && python3 pull_reddit_week_performance.py > "$OUTPUT_DIR/reddit-performance.json" 2>&1
echo "✓ Reddit data saved"

# Note: Google Ads, Microsoft Ads, LinkedIn, and Twitter scripts may need to be created
# based on the synter AGENTS.md structure

echo ""
echo "✅ Paid media data pull complete"
echo "Data saved to: $OUTPUT_DIR"
