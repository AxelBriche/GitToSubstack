import { readFile, writeFile, mkdir } from 'fs/promises'
import { existsSync } from 'fs'
import { join } from 'path'
import type { Article, ProjectContext, BuildInPublicPlan, Settings, DailyGeneration } from './types'

const CONTENT_DIR = './content'

async function ensureDir(dir: string): Promise<void> {
  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true })
  }
}

async function readJsonFile<T>(path: string, defaultValue: T): Promise<T> {
  try {
    const content = await readFile(path, 'utf-8')
    return JSON.parse(content)
  } catch {
    return defaultValue
  }
}

async function writeJsonFile(path: string, data: unknown): Promise<void> {
  const dir = path.substring(0, path.lastIndexOf('/'))
  await ensureDir(dir)
  await writeFile(path, JSON.stringify(data, null, 2), 'utf-8')
}

// Articles
export async function getArticles(): Promise<Article[]> {
  const articles: Article[] = []

  for (const lang of ['fr', 'en'] as const) {
    const dir = join(CONTENT_DIR, 'articles', lang)
    await ensureDir(dir)

    const { readdir } = await import('fs/promises')
    const files = await readdir(dir).catch(() => [])

    for (const file of files) {
      if (file.endsWith('.json')) {
        const article = await readJsonFile<Article>(join(dir, file), null as unknown as Article)
        if (article) articles.push(article)
      }
    }
  }

  return articles.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export async function getArticle(id: string): Promise<Article | null> {
  const articles = await getArticles()
  return articles.find(a => a.id === id) || null
}

export async function saveArticle(article: Article): Promise<void> {
  const path = join(CONTENT_DIR, 'articles', article.lang, `${article.id}.json`)
  await writeJsonFile(path, article)
}

export async function deleteArticle(id: string): Promise<void> {
  const article = await getArticle(id)
  if (!article) return

  const path = join(CONTENT_DIR, 'articles', article.lang, `${article.id}.json`)
  const { unlink } = await import('fs/promises')
  await unlink(path).catch(() => {})
}

// Drafts (today's pending articles)
export async function getDrafts(): Promise<DailyGeneration | null> {
  return readJsonFile(join(CONTENT_DIR, 'drafts', 'today.json'), null)
}

export async function saveDrafts(generation: DailyGeneration): Promise<void> {
  await writeJsonFile(join(CONTENT_DIR, 'drafts', 'today.json'), generation)
}

export async function clearDrafts(): Promise<void> {
  const { unlink } = await import('fs/promises')
  await unlink(join(CONTENT_DIR, 'drafts', 'today.json')).catch(() => {})
}

// Project Context
export async function getProjectContext(): Promise<ProjectContext | null> {
  return readJsonFile(join(CONTENT_DIR, 'context.json'), null)
}

export async function saveProjectContext(context: ProjectContext): Promise<void> {
  await writeJsonFile(join(CONTENT_DIR, 'context.json'), context)
}

// Build in Public Plan
export async function getBuildInPublicPlan(): Promise<BuildInPublicPlan> {
  const defaultPlan: BuildInPublicPlan = {
    currentPhase: 'launch',
    phases: [
      {
        name: 'launch',
        description: 'Getting started, building foundation',
        status: 'current',
        suggestedAngles: ['Why I started this', 'The problem I\'m solving', 'First steps']
      },
      {
        name: 'build',
        description: 'Core features, main development',
        status: 'upcoming',
        suggestedAngles: ['Feature deep-dives', 'Technical challenges', 'User feedback']
      },
      {
        name: 'grow',
        description: 'User acquisition, iteration',
        status: 'upcoming',
        suggestedAngles: ['First users', 'Metrics', 'Pivots and learnings']
      }
    ],
    narrativeArcs: [],
    lastUpdated: new Date().toISOString()
  }

  return readJsonFile(join(CONTENT_DIR, 'plan.json'), defaultPlan)
}

export async function saveBuildInPublicPlan(plan: BuildInPublicPlan): Promise<void> {
  await writeJsonFile(join(CONTENT_DIR, 'plan.json'), plan)
}

// Settings
export async function getSettings(): Promise<Settings> {
  const defaultSettings: Settings = {
    projectPath: '',
    substackEmail: '',
    languages: ['fr', 'en'],
    generationTime: '04:00',
    publishTimes: {
      weekday: '10:00',
      weekend: '09:00'
    },
    ollamaModel: 'mistral',
    framework: `## Article Framework

### Angle
Choose ONE compelling angle:
- A lesson learned
- A milestone reached
- A challenge overcome
- A decision explained
- A vision shared

### Structure
1. **Hook** - Start with something relatable or intriguing
2. **Context** - Brief background (1-2 sentences)
3. **Story** - What happened, told as a journey
4. **Value** - The insight, lesson, or takeaway
5. **Forward** - What's next, invitation to follow

### Tone
- Authentic and personal
- Optimistic but honest
- User-focused, not tech-focused
- Conversational, not corporate`
  }

  return readJsonFile(join(CONTENT_DIR, 'settings.json'), defaultSettings)
}

export async function saveSettings(settings: Settings): Promise<void> {
  await writeJsonFile(join(CONTENT_DIR, 'settings.json'), settings)
}
