#!/bin/bash

# HRMS Deployment Script for cPanel
# This script runs on the server to finalize deployment

set -e

echo "======================================"
echo "🚀 Starting HRMS Deployment"
echo "======================================"

# Configuration
DEPLOY_DIR="/home/yourusername/public_html/hrms.itcorpinc.com"
NODE_ENV="production"

echo "📍 Deployment Directory: $DEPLOY_DIR"

# Check if directory exists
if [ ! -d "$DEPLOY_DIR" ]; then
    echo "❌ Deployment directory does not exist: $DEPLOY_DIR"
    exit 1
fi

# Navigate to deployment directory
cd "$DEPLOY_DIR"

echo "📦 Pulling latest code..."
git pull origin main || git pull origin master

echo "📥 Installing dependencies..."
npm install --production

echo "🔨 Building application..."
npm run build

echo "✅ Build completed successfully!"

# Optional: Run type-check in production
echo "🔍 Running type-check..."
npm run type-check || echo "⚠️  Type-check warnings found (continuing anyway)"

# Optional: Clear any cache
if [ -d "$DEPLOY_DIR/node_modules/.cache" ]; then
    echo "🧹 Clearing cache..."
    rm -rf "$DEPLOY_DIR/node_modules/.cache"
fi

echo "======================================"
echo "✅ Deployment completed successfully!"
echo "======================================"
echo "🌐 Application URL: https://hrms.itcorpinc.com"
echo "⏰ Deployment completed at: $(date)"
