export interface Article {
  id: string
  title: string
  content: string
  contentHtml?: string
  lang: 'fr' | 'en'
  status: 'draft' | 'ready' | 'scheduled' | 'published'
  createdAt: string
  updatedAt: string
  scheduledAt?: string
  publishedAt?: string
  gitCommits: string[]
  questions: Question[]
  answers: Record<string, string>
}

export interface Question {
  id: string
  text: string
  type: 'context' | 'emotion' | 'vision' | 'target'
  answered: boolean
}

export interface GitCommit {
  hash: string
  message: string
  author: string
  date: string
  diff: string
  files: string[]
}

export interface GitAnalysis {
  commits: GitCommit[]
  summary: string
  filesChanged: number
  insertions: number
  deletions: number
  period: {
    from: string
    to: string
  }
}

export interface ProjectContext {
  name: string
  description: string
  target: string
  vision: string
  features: Feature[]
  techStack: string[]
  lastUpdated: string
}

export interface Feature {
  name: string
  description: string
  status: 'planned' | 'in-progress' | 'done'
  addedAt: string
}

export interface BuildInPublicPlan {
  currentPhase: string
  phases: Phase[]
  narrativeArcs: NarrativeArc[]
  lastUpdated: string
}

export interface Phase {
  name: string
  description: string
  status: 'upcoming' | 'current' | 'completed'
  suggestedAngles: string[]
}

export interface NarrativeArc {
  title: string
  articles: string[]
  theme: string
}

export interface Settings {
  projectPath: string
  substackEmail: string
  languages: ('fr' | 'en')[]
  generationTime: string
  publishTimes: {
    weekday: string
    weekend: string
  }
  ollamaModel: string
  framework: string
}

export interface DailyGeneration {
  date: string
  gitAnalysis: GitAnalysis
  articles: {
    fr?: Article
    en?: Article
  }
  questions: Question[]
}
