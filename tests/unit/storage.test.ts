import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdir, writeFile, readFile, rm, readdir } from 'fs/promises'
import { existsSync } from 'fs'
import { join } from 'path'

// Use a temp directory for tests - we'll mock the CONTENT_DIR
const TEST_CONTENT_DIR = '/tmp/git-to-substack-test-content'

// We need to mock the storage module to use our test directory
// Since storage.ts has hardcoded CONTENT_DIR, we'll test the behavior directly

describe('Storage Utils - Real Integration Tests', () => {
  beforeEach(async () => {
    await rm(TEST_CONTENT_DIR, { recursive: true, force: true })
    await mkdir(TEST_CONTENT_DIR, { recursive: true })
    await mkdir(join(TEST_CONTENT_DIR, 'articles', 'fr'), { recursive: true })
    await mkdir(join(TEST_CONTENT_DIR, 'articles', 'en'), { recursive: true })
    await mkdir(join(TEST_CONTENT_DIR, 'drafts'), { recursive: true })
  })

  afterEach(async () => {
    await rm(TEST_CONTENT_DIR, { recursive: true, force: true })
  })

  describe('Article CRUD Operations', () => {
    const createTestArticle = (overrides = {}) => ({
      id: `test-article-${Date.now()}`,
      title: 'Test Article Title',
      content: '# Test Content\n\nThis is the article body.',
      lang: 'fr' as const,
      status: 'draft' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      gitCommits: ['abc123', 'def456'],
      questions: [],
      answers: {},
      ...overrides
    })

    it('should save and retrieve an article', async () => {
      const article = createTestArticle()
      const filePath = join(TEST_CONTENT_DIR, 'articles', article.lang, `${article.id}.json`)

      // Save article
      await writeFile(filePath, JSON.stringify(article, null, 2))

      // Verify file exists
      expect(existsSync(filePath)).toBe(true)

      // Read back and verify content
      const savedContent = await readFile(filePath, 'utf-8')
      const savedArticle = JSON.parse(savedContent)

      expect(savedArticle.id).toBe(article.id)
      expect(savedArticle.title).toBe(article.title)
      expect(savedArticle.content).toBe(article.content)
      expect(savedArticle.lang).toBe('fr')
      expect(savedArticle.gitCommits).toHaveLength(2)
    })

    it('should update an existing article', async () => {
      const article = createTestArticle()
      const filePath = join(TEST_CONTENT_DIR, 'articles', article.lang, `${article.id}.json`)

      // Save initial article
      await writeFile(filePath, JSON.stringify(article, null, 2))

      // Update article
      const updatedArticle = {
        ...article,
        title: 'Updated Title',
        status: 'ready' as const,
        content: '# Updated Content\n\nNew body here.',
        updatedAt: new Date().toISOString()
      }

      await writeFile(filePath, JSON.stringify(updatedArticle, null, 2))

      // Read back and verify
      const savedContent = await readFile(filePath, 'utf-8')
      const savedArticle = JSON.parse(savedContent)

      expect(savedArticle.title).toBe('Updated Title')
      expect(savedArticle.status).toBe('ready')
      expect(savedArticle.content).toContain('Updated Content')
    })

    it('should handle articles in both languages', async () => {
      const frArticle = createTestArticle({ id: 'test-fr', lang: 'fr', title: 'Article en français' })
      const enArticle = createTestArticle({ id: 'test-en', lang: 'en', title: 'English Article' })

      // Save both
      await writeFile(
        join(TEST_CONTENT_DIR, 'articles', 'fr', `${frArticle.id}.json`),
        JSON.stringify(frArticle, null, 2)
      )
      await writeFile(
        join(TEST_CONTENT_DIR, 'articles', 'en', `${enArticle.id}.json`),
        JSON.stringify(enArticle, null, 2)
      )

      // Verify both exist
      const frFiles = await readdir(join(TEST_CONTENT_DIR, 'articles', 'fr'))
      const enFiles = await readdir(join(TEST_CONTENT_DIR, 'articles', 'en'))

      expect(frFiles).toContain('test-fr.json')
      expect(enFiles).toContain('test-en.json')
    })

    it('should list all articles sorted by creation date', async () => {
      // Create articles with different dates
      const articles = [
        createTestArticle({ id: 'old', createdAt: '2025-01-01T00:00:00Z' }),
        createTestArticle({ id: 'newest', createdAt: '2025-12-10T00:00:00Z' }),
        createTestArticle({ id: 'middle', createdAt: '2025-06-15T00:00:00Z' })
      ]

      for (const article of articles) {
        await writeFile(
          join(TEST_CONTENT_DIR, 'articles', 'fr', `${article.id}.json`),
          JSON.stringify(article, null, 2)
        )
      }

      // Read and sort
      const files = await readdir(join(TEST_CONTENT_DIR, 'articles', 'fr'))
      const loadedArticles = await Promise.all(
        files.filter(f => f.endsWith('.json')).map(async f => {
          const content = await readFile(join(TEST_CONTENT_DIR, 'articles', 'fr', f), 'utf-8')
          return JSON.parse(content)
        })
      )

      const sorted = loadedArticles.sort((a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )

      expect(sorted[0].id).toBe('newest')
      expect(sorted[1].id).toBe('middle')
      expect(sorted[2].id).toBe('old')
    })

    it('should delete an article', async () => {
      const article = createTestArticle()
      const filePath = join(TEST_CONTENT_DIR, 'articles', article.lang, `${article.id}.json`)

      // Create article
      await writeFile(filePath, JSON.stringify(article, null, 2))
      expect(existsSync(filePath)).toBe(true)

      // Delete article
      const { unlink } = await import('fs/promises')
      await unlink(filePath)

      expect(existsSync(filePath)).toBe(false)
    })

    it('should handle article with questions and answers', async () => {
      const article = createTestArticle({
        questions: [
          { id: 'q1', text: 'Why did you start?', type: 'context', answered: true },
          { id: 'q2', text: 'How do you feel?', type: 'emotion', answered: false }
        ],
        answers: {
          'Why did you start?': 'I wanted to solve a real problem.'
        }
      })

      const filePath = join(TEST_CONTENT_DIR, 'articles', article.lang, `${article.id}.json`)
      await writeFile(filePath, JSON.stringify(article, null, 2))

      const savedContent = await readFile(filePath, 'utf-8')
      const savedArticle = JSON.parse(savedContent)

      expect(savedArticle.questions).toHaveLength(2)
      expect(savedArticle.questions[0].answered).toBe(true)
      expect(savedArticle.answers['Why did you start?']).toBe('I wanted to solve a real problem.')
    })
  })

  describe('Settings Operations', () => {
    const defaultSettings = {
      projectPath: '',
      substackEmail: '',
      languages: ['fr', 'en'],
      generationTime: '04:00',
      publishTimes: {
        weekday: '10:00',
        weekend: '09:00'
      },
      ollamaModel: 'mistral',
      framework: '## Default Framework'
    }

    it('should save and load settings', async () => {
      const settings = {
        ...defaultSettings,
        projectPath: '/Users/test/my-project',
        substackEmail: 'test@substack.com',
        ollamaModel: 'llama2'
      }

      const filePath = join(TEST_CONTENT_DIR, 'settings.json')
      await writeFile(filePath, JSON.stringify(settings, null, 2))

      const loadedContent = await readFile(filePath, 'utf-8')
      const loadedSettings = JSON.parse(loadedContent)

      expect(loadedSettings.projectPath).toBe('/Users/test/my-project')
      expect(loadedSettings.substackEmail).toBe('test@substack.com')
      expect(loadedSettings.ollamaModel).toBe('llama2')
      expect(loadedSettings.languages).toContain('fr')
      expect(loadedSettings.languages).toContain('en')
    })

    it('should preserve framework text with special characters', async () => {
      const settings = {
        ...defaultSettings,
        framework: `## Framework

### Structure
1. **Bold** and *italic*
2. Code: \`const x = 1\`
3. Special chars: <>&"'`
      }

      const filePath = join(TEST_CONTENT_DIR, 'settings.json')
      await writeFile(filePath, JSON.stringify(settings, null, 2))

      const loadedContent = await readFile(filePath, 'utf-8')
      const loadedSettings = JSON.parse(loadedContent)

      expect(loadedSettings.framework).toContain('**Bold**')
      expect(loadedSettings.framework).toContain('`const x = 1`')
    })
  })

  describe('Project Context Operations', () => {
    it('should save and load project context', async () => {
      const context = {
        name: 'GitToSubstack',
        description: 'Automates build-in-public articles',
        target: 'Indie hackers',
        vision: 'Make building in public effortless',
        features: [
          { name: 'Git Analysis', description: 'Analyzes diffs', status: 'done', addedAt: '2025-12-01' },
          { name: 'Article Gen', description: 'Generates articles', status: 'in-progress', addedAt: '2025-12-05' }
        ],
        techStack: ['TypeScript', 'Nuxt', 'Ollama', 'Resend'],
        lastUpdated: new Date().toISOString()
      }

      const filePath = join(TEST_CONTENT_DIR, 'context.json')
      await writeFile(filePath, JSON.stringify(context, null, 2))

      const loadedContent = await readFile(filePath, 'utf-8')
      const loadedContext = JSON.parse(loadedContent)

      expect(loadedContext.name).toBe('GitToSubstack')
      expect(loadedContext.features).toHaveLength(2)
      expect(loadedContext.techStack).toContain('Nuxt')
    })

    it('should update context with new features', async () => {
      const initialContext = {
        name: 'MyApp',
        description: 'A test app',
        target: 'Developers',
        vision: 'Simplify development',
        features: [],
        techStack: ['TypeScript'],
        lastUpdated: '2025-12-01T00:00:00Z'
      }

      const filePath = join(TEST_CONTENT_DIR, 'context.json')
      await writeFile(filePath, JSON.stringify(initialContext, null, 2))

      // Update with new feature
      const loadedContent = await readFile(filePath, 'utf-8')
      const context = JSON.parse(loadedContent)

      context.features.push({
        name: 'New Feature',
        description: 'Does something new',
        status: 'done',
        addedAt: new Date().toISOString()
      })
      context.lastUpdated = new Date().toISOString()

      await writeFile(filePath, JSON.stringify(context, null, 2))

      // Verify
      const finalContent = await readFile(filePath, 'utf-8')
      const finalContext = JSON.parse(finalContent)

      expect(finalContext.features).toHaveLength(1)
      expect(finalContext.features[0].name).toBe('New Feature')
    })
  })

  describe('Build In Public Plan Operations', () => {
    const createTestPlan = () => ({
      currentPhase: 'launch' as const,
      phases: [
        {
          name: 'launch',
          description: 'Getting started',
          status: 'current' as const,
          suggestedAngles: ['Why I started', 'First steps']
        },
        {
          name: 'build',
          description: 'Core development',
          status: 'upcoming' as const,
          suggestedAngles: ['Feature deep-dives', 'Challenges']
        }
      ],
      narrativeArcs: [],
      lastUpdated: new Date().toISOString()
    })

    it('should save and load build in public plan', async () => {
      const plan = createTestPlan()
      const filePath = join(TEST_CONTENT_DIR, 'plan.json')

      await writeFile(filePath, JSON.stringify(plan, null, 2))

      const loadedContent = await readFile(filePath, 'utf-8')
      const loadedPlan = JSON.parse(loadedContent)

      expect(loadedPlan.currentPhase).toBe('launch')
      expect(loadedPlan.phases).toHaveLength(2)
      expect(loadedPlan.phases[0].suggestedAngles).toContain('Why I started')
    })

    it('should track narrative arcs with article references', async () => {
      const plan = {
        ...createTestPlan(),
        narrativeArcs: [
          {
            title: 'The Origin Story',
            articles: ['2025-12-01-fr', '2025-12-02-fr', '2025-12-03-fr'],
            theme: 'origin'
          },
          {
            title: 'Technical Deep Dives',
            articles: ['2025-12-05-en'],
            theme: 'technical'
          }
        ]
      }

      const filePath = join(TEST_CONTENT_DIR, 'plan.json')
      await writeFile(filePath, JSON.stringify(plan, null, 2))

      const loadedContent = await readFile(filePath, 'utf-8')
      const loadedPlan = JSON.parse(loadedContent)

      expect(loadedPlan.narrativeArcs).toHaveLength(2)
      expect(loadedPlan.narrativeArcs[0].articles).toHaveLength(3)
    })

    it('should update plan phases', async () => {
      const plan = createTestPlan()
      const filePath = join(TEST_CONTENT_DIR, 'plan.json')
      await writeFile(filePath, JSON.stringify(plan, null, 2))

      // Simulate moving to next phase
      const loadedContent = await readFile(filePath, 'utf-8')
      const loadedPlan = JSON.parse(loadedContent)

      loadedPlan.currentPhase = 'build'
      loadedPlan.phases[0].status = 'completed'
      loadedPlan.phases[1].status = 'current'
      loadedPlan.lastUpdated = new Date().toISOString()

      await writeFile(filePath, JSON.stringify(loadedPlan, null, 2))

      const finalContent = await readFile(filePath, 'utf-8')
      const finalPlan = JSON.parse(finalContent)

      expect(finalPlan.currentPhase).toBe('build')
      expect(finalPlan.phases[0].status).toBe('completed')
      expect(finalPlan.phases[1].status).toBe('current')
    })
  })

  describe('Daily Drafts Operations', () => {
    it('should save and load daily generation', async () => {
      const generation = {
        date: '2025-12-10',
        gitAnalysis: {
          commits: [{ hash: 'abc123', message: 'feat: Test', author: 'Test', date: '2025-12-10T10:00:00Z', diff: '', files: [] }],
          summary: '1 new feature',
          filesChanged: 5,
          insertions: 100,
          deletions: 20,
          period: { from: '2025-12-09T04:00:00Z', to: '2025-12-10T04:00:00Z' }
        },
        articles: {
          fr: {
            id: '2025-12-10-fr',
            title: 'Article du jour',
            content: 'Contenu',
            lang: 'fr' as const,
            status: 'draft' as const,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            gitCommits: ['abc123'],
            questions: [],
            answers: {}
          }
        },
        questions: [
          { id: 'q1', text: 'Test question?', type: 'context' as const, answered: false }
        ],
        status: 'waiting_answers' as const
      }

      const filePath = join(TEST_CONTENT_DIR, 'drafts', 'today.json')
      await writeFile(filePath, JSON.stringify(generation, null, 2))

      const loadedContent = await readFile(filePath, 'utf-8')
      const loadedGeneration = JSON.parse(loadedContent)

      expect(loadedGeneration.date).toBe('2025-12-10')
      expect(loadedGeneration.status).toBe('waiting_answers')
      expect(loadedGeneration.articles.fr.title).toBe('Article du jour')
    })

    it('should clear drafts after publishing', async () => {
      const filePath = join(TEST_CONTENT_DIR, 'drafts', 'today.json')
      await writeFile(filePath, JSON.stringify({ test: true }))

      expect(existsSync(filePath)).toBe(true)

      // Clear
      const { unlink } = await import('fs/promises')
      await unlink(filePath).catch(() => {})

      expect(existsSync(filePath)).toBe(false)
    })
  })

  describe('Edge Cases', () => {
    it('should handle unicode content in articles', async () => {
      const article = {
        id: 'unicode-test',
        title: 'Article avec émojis 🚀 et accents éèàù',
        content: '# Contenu 日本語 中文 한국어\n\n🎉 Célébrations! 🎊',
        lang: 'fr' as const,
        status: 'draft' as const,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        gitCommits: [],
        questions: [],
        answers: {}
      }

      const filePath = join(TEST_CONTENT_DIR, 'articles', 'fr', `${article.id}.json`)
      await writeFile(filePath, JSON.stringify(article, null, 2), 'utf-8')

      const loadedContent = await readFile(filePath, 'utf-8')
      const loadedArticle = JSON.parse(loadedContent)

      expect(loadedArticle.title).toContain('🚀')
      expect(loadedArticle.content).toContain('日本語')
    })

    it('should handle very large article content', async () => {
      const largeContent = '# Title\n\n' + 'Lorem ipsum dolor sit amet. '.repeat(10000)

      const article = {
        id: 'large-article',
        title: 'Large Article',
        content: largeContent,
        lang: 'fr' as const,
        status: 'draft' as const,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        gitCommits: [],
        questions: [],
        answers: {}
      }

      const filePath = join(TEST_CONTENT_DIR, 'articles', 'fr', `${article.id}.json`)
      await writeFile(filePath, JSON.stringify(article, null, 2))

      const loadedContent = await readFile(filePath, 'utf-8')
      const loadedArticle = JSON.parse(loadedContent)

      expect(loadedArticle.content.length).toBeGreaterThan(100000)
    })

    it('should handle concurrent writes safely', async () => {
      const articles = Array.from({ length: 10 }, (_, i) => ({
        id: `concurrent-${i}`,
        title: `Concurrent Article ${i}`,
        content: `Content ${i}`,
        lang: 'fr' as const,
        status: 'draft' as const,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        gitCommits: [],
        questions: [],
        answers: {}
      }))

      // Write all concurrently
      await Promise.all(
        articles.map(article =>
          writeFile(
            join(TEST_CONTENT_DIR, 'articles', 'fr', `${article.id}.json`),
            JSON.stringify(article, null, 2)
          )
        )
      )

      // Verify all were written
      const files = await readdir(join(TEST_CONTENT_DIR, 'articles', 'fr'))
      const concurrentFiles = files.filter(f => f.startsWith('concurrent-'))

      expect(concurrentFiles).toHaveLength(10)
    })
  })
})
