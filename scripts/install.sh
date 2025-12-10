#!/bin/bash

# GitToSubstack Installation Script
# This script sets up everything needed to run GitToSubstack

set -e

echo "🚀 GitToSubstack Installation"
echo "=============================="
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Get script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

# Check prerequisites
echo "Checking prerequisites..."

# Check Node.js
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js is not installed${NC}"
    echo "Please install Node.js 18+ from https://nodejs.org"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}❌ Node.js version must be 18 or higher${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Node.js $(node -v)${NC}"

# Check pnpm
if ! command -v pnpm &> /dev/null; then
    echo -e "${YELLOW}⚠ pnpm not found, installing...${NC}"
    npm install -g pnpm
fi
echo -e "${GREEN}✓ pnpm installed${NC}"

# Check Ollama
if ! command -v ollama &> /dev/null; then
    echo -e "${YELLOW}⚠ Ollama not found${NC}"
    echo "Please install Ollama from https://ollama.ai"
    echo "Then run: ollama pull mistral"
else
    echo -e "${GREEN}✓ Ollama installed${NC}"

    # Check if mistral model is available
    if ! ollama list | grep -q "mistral"; then
        echo -e "${YELLOW}⚠ Mistral model not found, pulling...${NC}"
        ollama pull mistral
    fi
    echo -e "${GREEN}✓ Mistral model available${NC}"
fi

# Install dependencies
echo ""
echo "Installing dependencies..."
cd "$PROJECT_DIR"
pnpm install

# Create content directories
echo ""
echo "Creating content directories..."
mkdir -p content/articles/fr
mkdir -p content/articles/en
mkdir -p content/drafts

# Create .env file if not exists
if [ ! -f .env ]; then
    echo ""
    echo "Creating .env file..."
    cat > .env << 'EOF'
# Resend API Key (get one at https://resend.com)
RESEND_API_KEY=

# Your Substack publication email
SUBSTACK_EMAIL=

# Ollama configuration (defaults work for local installation)
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=mistral
EOF
    echo -e "${YELLOW}⚠ Please edit .env file with your API keys${NC}"
fi

# Setup launchd (optional)
echo ""
read -p "Do you want to setup automatic daily generation at 4am? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    PLIST_NAME="com.gittosubstack.daily"
    PLIST_PATH="$HOME/Library/LaunchAgents/$PLIST_NAME.plist"

    cat > "$PLIST_PATH" << EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>$PLIST_NAME</string>
    <key>ProgramArguments</key>
    <array>
        <string>$(which node)</string>
        <string>$PROJECT_DIR/scripts/daily.mjs</string>
    </array>
    <key>StartCalendarInterval</key>
    <dict>
        <key>Hour</key>
        <integer>4</integer>
        <key>Minute</key>
        <integer>0</integer>
    </dict>
    <key>StandardOutPath</key>
    <string>$PROJECT_DIR/logs/daily.log</string>
    <key>StandardErrorPath</key>
    <string>$PROJECT_DIR/logs/daily-error.log</string>
    <key>WorkingDirectory</key>
    <string>$PROJECT_DIR</string>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin</string>
    </dict>
</dict>
</plist>
EOF

    mkdir -p "$PROJECT_DIR/logs"

    # Load the agent
    launchctl unload "$PLIST_PATH" 2>/dev/null || true
    launchctl load "$PLIST_PATH"

    echo -e "${GREEN}✓ Daily generation scheduled for 4am${NC}"
    echo "  To disable: launchctl unload $PLIST_PATH"
fi

# Final instructions
echo ""
echo "=============================="
echo -e "${GREEN}✓ Installation complete!${NC}"
echo ""
echo "Next steps:"
echo "1. Edit .env with your Resend API key and Substack email"
echo "2. Make sure Ollama is running: ollama serve"
echo "3. Start the app: pnpm dev"
echo "4. Open http://localhost:3000"
echo "5. Go to Settings and configure your project path"
echo ""
echo "Happy building in public! 🎉"
