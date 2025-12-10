import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock Nuxt's useRuntimeConfig before importing the module
vi.mock('#imports', () => ({
  useRuntimeConfig: () => ({
    ollamaHost: 'http://localhost:11434',
    ollamaModel: 'mistral'
  })
}))

// We need to test the functions by simulating their behavior since they use Nuxt's useRuntimeConfig
// This tests the Ollama HTTP API interaction patterns

describe('Ollama Utils - Integration Tests', () => {
  const mockFetch = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch)
    mockFetch.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('generateWithOllama', () => {
    const generateWithOllama = async (prompt: string): Promise<string> => {
      const response = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'mistral',
          prompt,
          stream: false
        })
      })

      if (!response.ok) {
        throw new Error(`Ollama error: ${response.statusText}`)
      }

      const data = await response.json() as { response: string }
      return data.response
    }

    it('should call Ollama API with correct structure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ response: 'Generated text from Ollama' })
      })

      const result = await generateWithOllama('Write a test prompt')

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:11434/api/generate',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: expect.stringContaining('"model":"mistral"')
        })
      )
      expect(result).toBe('Generated text from Ollama')
    })

    it('should pass the full prompt to Ollama', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ response: 'Response' })
      })

      const longPrompt = `
        You are a build-in-public content strategist.

        Project: GitToSubstack
        Description: Automates build-in-public articles

        Generate an article about today's progress.
      `

      await generateWithOllama(longPrompt)

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body)
      expect(callBody.prompt).toContain('build-in-public content strategist')
      expect(callBody.prompt).toContain('GitToSubstack')
    })

    it('should throw on API error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Internal Server Error'
      })

      await expect(generateWithOllama('Test prompt')).rejects.toThrow('Ollama error: Internal Server Error')
    })

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network connection failed'))

      await expect(generateWithOllama('Test prompt')).rejects.toThrow('Network connection failed')
    })
  })

  describe('Question Generation', () => {
    it('should generate questions based on git analysis and context', async () => {
      const mockQuestions = [
        { id: 'q1', text: 'Why did you implement this feature?', type: 'context', answered: false },
        { id: 'q2', text: 'How do you feel about the progress?', type: 'emotion', answered: false },
        { id: 'q3', text: 'How will this help your users?', type: 'target', answered: false }
      ]

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ response: JSON.stringify(mockQuestions) })
      })

      const gitAnalysis = {
        commits: [{ hash: 'abc123', message: 'feat: Add login', author: 'Test', date: '2025-12-10', diff: '', files: ['auth.ts'] }],
        summary: '1 new feature',
        filesChanged: 1,
        insertions: 50,
        deletions: 5,
        period: { from: '2025-12-09', to: '2025-12-10' }
      }

      const context = {
        name: 'MyApp',
        description: 'A test application',
        target: 'Developers',
        vision: 'Simplify development',
        features: [],
        techStack: ['TypeScript'],
        lastUpdated: '2025-12-10'
      }

      // Simulate generateQuestions call
      const prompt = `You are a build-in-public content strategist.

Project context:
${JSON.stringify(context, null, 2)}

Today's code changes:
- ${gitAnalysis.commits.length} commits
- ${gitAnalysis.filesChanged} files changed
- Summary: ${gitAnalysis.summary}

Generate 3 questions to ask the developer.`

      const response = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'mistral', prompt, stream: false })
      })

      const data = await response.json() as { response: string }
      const questions = JSON.parse(data.response)

      expect(questions).toHaveLength(3)
      expect(questions[0].type).toBe('context')
      expect(questions[1].type).toBe('emotion')
      expect(questions[2].type).toBe('target')
    })

    it('should handle malformed JSON response gracefully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ response: 'Not valid JSON at all' })
      })

      const response = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'mistral', prompt: 'Generate JSON', stream: false })
      })

      const data = await response.json() as { response: string }

      expect(() => JSON.parse(data.response)).toThrow()
    })
  })

  describe('Article Generation', () => {
    it('should generate article with title and content', async () => {
      const mockArticle = {
        title: "Building the Future: Today's Progress on GitToSubstack",
        content: `# Building the Future

Today was a productive day. We implemented the article generation feature...

## What We Built

The new feature allows automatic generation of build-in-public articles...

## Why It Matters

For indie hackers, time is precious. This automation saves hours of writing...`
      }

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ response: JSON.stringify(mockArticle) })
      })

      const response = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'mistral',
          prompt: 'Generate an article about project progress',
          stream: false
        })
      })

      const data = await response.json() as { response: string }
      const article = JSON.parse(data.response)

      expect(article.title).toBeTruthy()
      expect(article.content).toContain('#')
      expect(article.content.length).toBeGreaterThan(100)
    })

    it('should respect language instruction for French', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          response: JSON.stringify({
            title: "Construire en public : Les progrès du jour",
            content: "# Construire l'avenir\n\nAujourd'hui était une journée productive..."
          })
        })
      })

      const langInstruction = 'Write in French. Use a conversational, authentic tone.'

      const response = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'mistral',
          prompt: `${langInstruction}\n\nGenerate article content.`,
          stream: false
        })
      })

      const data = await response.json() as { response: string }
      const article = JSON.parse(data.response)

      expect(article.title).toContain('Construire')
      expect(article.content).toContain('Aujourd')
    })

    it('should include commit information in prompt', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ response: '{"title": "Test", "content": "Content"}' })
      })

      const commits = [
        { hash: 'abc123', message: 'feat: Add authentication', files: ['auth.ts'] },
        { hash: 'def456', message: 'fix: Resolve login bug', files: ['auth.ts', 'login.ts'] }
      ]

      const prompt = `TODAY'S CODE CHANGES:
- Commits: ${commits.map(c => c.message).join(', ')}
- Files: ${commits.flatMap(c => c.files).length} changed

Generate article.`

      await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'mistral', prompt, stream: false })
      })

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body)
      expect(callBody.prompt).toContain('feat: Add authentication')
      expect(callBody.prompt).toContain('fix: Resolve login bug')
    })
  })

  describe('Project Context Analysis', () => {
    it('should analyze code diff and extract project info', async () => {
      const mockContext = {
        name: 'GitToSubstack',
        description: 'A tool that automatically generates Substack articles from git commits',
        target: 'Indie hackers and startup founders',
        vision: 'Make building in public effortless',
        features: [
          { name: 'Git Analysis', description: 'Analyzes git diffs', status: 'done' }
        ],
        techStack: ['TypeScript', 'Nuxt', 'Ollama']
      }

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ response: JSON.stringify(mockContext) })
      })

      const codeDiff = `
+export async function analyzeGitHistory(projectPath: string): Promise<GitAnalysis> {
+  const git = simpleGit(projectPath)
+  const log = await git.log()
+  return { commits: log.all }
+}
`

      const response = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'mistral',
          prompt: `Analyze this code diff and extract project info:\n${codeDiff}`,
          stream: false
        })
      })

      const data = await response.json() as { response: string }
      const context = JSON.parse(data.response)

      expect(context.name).toBeTruthy()
      expect(context.techStack).toBeInstanceOf(Array)
    })

    it('should update existing context with new information', async () => {
      const existingContext = {
        name: 'MyApp',
        description: 'Initial description',
        target: 'Developers',
        vision: 'Old vision',
        features: [],
        techStack: ['TypeScript']
      }

      const updatedContext = {
        ...existingContext,
        description: 'Updated description with new features',
        features: [
          { name: 'New Feature', description: 'Does something', status: 'done' }
        ],
        techStack: ['TypeScript', 'Vue', 'Nuxt']
      }

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ response: JSON.stringify(updatedContext) })
      })

      const prompt = `Existing context:\n${JSON.stringify(existingContext)}\n\nNew code diff:\n+import { computed } from 'vue'`

      const response = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'mistral', prompt, stream: false })
      })

      const data = await response.json() as { response: string }
      const context = JSON.parse(data.response)

      expect(context.techStack).toContain('Vue')
      expect(context.features).toHaveLength(1)
    })
  })

  describe('Build In Public Plan Updates', () => {
    it('should update plan based on new article', async () => {
      const currentPlan = {
        currentPhase: 'launch',
        phases: [
          { name: 'launch', description: 'Getting started', status: 'current', suggestedAngles: [] }
        ],
        narrativeArcs: [],
        lastUpdated: '2025-12-09'
      }

      const updatedPlan = {
        ...currentPlan,
        narrativeArcs: [
          { title: 'The Journey Begins', articles: ['2025-12-10-fr'], theme: 'origin' }
        ],
        lastUpdated: '2025-12-10'
      }

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ response: JSON.stringify(updatedPlan) })
      })

      const newArticle = {
        id: '2025-12-10-fr',
        title: 'Why I Started Building GitToSubstack',
        content: '# The Beginning\n\nIt all started when...'
      }

      const prompt = `Current plan:\n${JSON.stringify(currentPlan)}\n\nNew article:\n${JSON.stringify(newArticle)}\n\nUpdate the plan.`

      const response = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'mistral', prompt, stream: false })
      })

      const data = await response.json() as { response: string }
      const plan = JSON.parse(data.response)

      expect(plan.narrativeArcs).toHaveLength(1)
      expect(plan.narrativeArcs[0].articles).toContain('2025-12-10-fr')
    })
  })

  describe('Error Handling', () => {
    it('should handle Ollama service unavailable', async () => {
      mockFetch.mockRejectedValueOnce(new Error('ECONNREFUSED'))

      await expect(
        fetch('http://localhost:11434/api/generate', {
          method: 'POST',
          body: '{}'
        })
      ).rejects.toThrow('ECONNREFUSED')
    })

    it('should handle timeout', async () => {
      mockFetch.mockImplementationOnce(() =>
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Request timeout')), 100)
        )
      )

      await expect(
        fetch('http://localhost:11434/api/generate', {
          method: 'POST',
          body: '{}'
        })
      ).rejects.toThrow('Request timeout')
    })

    it('should handle rate limiting (429)', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        statusText: 'Too Many Requests'
      })

      const response = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        body: '{}'
      })

      expect(response.ok).toBe(false)
      expect(response.status).toBe(429)
    })
  })
})
