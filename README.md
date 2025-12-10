# GitToSubstack

> Transform your daily git commits into compelling build-in-public articles, automatically.

GitToSubstack is a co-pilot for building in public. It analyzes your code changes, asks you contextual questions, and generates authentic articles that tell the story of your product journey.

## Features

- **Automatic Git Analysis** - Analyzes your commits from the last 24 hours
- **AI-Powered Article Generation** - Uses Mistral via Ollama (runs locally, free)
- **Contextual Questions** - AI asks you 2-3 questions to enrich articles with human context
- **Dual Language Support** - Generates both French and English versions
- **Notion-like Editor** - Review and edit articles with a beautiful TipTap editor
- **Scheduled Publishing** - Publishes to Substack at optimal times
- **Build-in-Public Plan** - Maintains an editorial roadmap and narrative arcs
- **Project Memory** - AI learns and documents your project over time
- **macOS Notifications** - Get notified when articles are ready for review

## Stack

- **Frontend**: Nuxt 3 + Nuxt UI + TipTap Editor
- **LLM**: Mistral via Ollama (local)
- **Email**: Resend
- **Scheduling**: launchd (macOS)

## Quick Start

### Prerequisites

- Node.js 18+
- [Ollama](https://ollama.ai) with Mistral model
- [Resend](https://resend.com) account (free tier: 3000 emails/month)
- A Substack publication

### Installation

```bash
# Clone the repo
git clone https://github.com/yourusername/GitToSubstack.git
cd GitToSubstack

# Run the install script
chmod +x scripts/install.sh
./scripts/install.sh
```

Or manually:

```bash
# Install dependencies
pnpm install

# Copy environment variables
cp .env.example .env

# Edit .env with your API keys
# - RESEND_API_KEY
# - SUBSTACK_EMAIL

# Make sure Ollama is running with Mistral
ollama pull mistral
ollama serve

# Start the app
pnpm dev
```

### Configuration

1. Open http://localhost:3000
2. Go to **Settings**
3. Configure:
   - **Project Path**: Path to the git repo you want to track
   - **Substack Email**: Your publication's email address
   - **Languages**: Choose FR, EN, or both
   - **Article Framework**: Customize how articles are written

### Daily Flow

1. **4:00 AM** - Script analyzes your git commits from the last 24h
2. **Morning** - You get a macOS notification
3. **Open the app** - Answer 2-3 contextual questions
4. **Review** - Edit articles in the Notion-like editor
5. **Publish** - Schedule for optimal time

## Project Structure

```
GitToSubstack/
├── app/
│   ├── pages/
│   │   ├── index.vue         # Dashboard
│   │   ├── questions.vue     # Answer AI questions
│   │   ├── articles/[id].vue # Article editor
│   │   ├── plan.vue          # Build-in-public roadmap
│   │   └── settings.vue      # Configuration
│   └── components/
├── server/
│   ├── api/                  # API routes
│   └── utils/
│       ├── ollama.ts         # LLM integration
│       ├── git.ts            # Git analysis
│       ├── resend.ts         # Email/Substack
│       ├── notify.ts         # macOS notifications
│       └── storage.ts        # Data persistence
├── content/
│   ├── articles/             # Published articles
│   ├── context.json          # Project context (AI-maintained)
│   └── plan.json             # Editorial roadmap
└── scripts/
    ├── daily.mjs             # Daily generation script
    └── install.sh            # Installation helper
```

## API Routes

| Route | Method | Description |
|-------|--------|-------------|
| `/api/generate` | POST | Trigger article generation |
| `/api/articles` | GET | List all articles |
| `/api/articles/:id` | GET/PUT/DELETE | Article CRUD |
| `/api/articles/publish` | POST | Schedule publication |
| `/api/questions` | GET | Get pending questions |
| `/api/questions/answer` | POST | Submit answers |
| `/api/settings` | GET/PUT | App settings |
| `/api/context` | GET | Project context |
| `/api/plan` | GET/PUT | Build-in-public plan |

## Scheduling (macOS)

The install script can set up automatic daily generation:

```bash
# Manual setup
cp scripts/com.gittosubstack.daily.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/com.gittosubstack.daily.plist

# Check status
launchctl list | grep gittosubstack

# Disable
launchctl unload ~/Library/LaunchAgents/com.gittosubstack.daily.plist
```

## Development

```bash
# Start dev server
pnpm dev

# Type check
pnpm typecheck

# Lint
pnpm lint

# Build for production
pnpm build
```

## Philosophy

This tool is designed to make building in public effortless:

1. **Value over updates** - Articles aren't just changelog dumps. The AI finds angles that provide real value to readers.

2. **Human + AI collaboration** - The AI generates drafts, but your answers to contextual questions make articles authentic.

3. **Narrative continuity** - The AI maintains a build-in-public plan, ensuring your articles tell a coherent story over time.

4. **Product-focused** - Articles talk about benefits, vision, and user impact—not technical implementation details.

## License

MIT

---

Built with ❤️ for indie hackers, founders, and makers who believe in building in public.
