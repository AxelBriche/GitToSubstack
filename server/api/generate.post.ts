import { analyzeGitHistory } from '../utils/git'
import { analyzeProjectFromCode, generateQuestions, generateArticle } from '../utils/ollama'
import { getProjectContext, saveProjectContext, getBuildInPublicPlan, getSettings, saveDrafts, getArticles } from '../utils/storage'
import { notifyQuestionsWaiting } from '../utils/notify'
import type { DailyGeneration, Article } from '../utils/types'

export default defineEventHandler(async () => {
  const settings = await getSettings()

  if (!settings.projectPath) {
    throw createError({ statusCode: 400, message: 'Project path not configured. Go to Settings.' })
  }

  // Calculate time range (last 24 hours from generation time)
  const now = new Date()
  const since = new Date(now)
  since.setHours(since.getHours() - 24)

  // Analyze git history
  const gitAnalysis = await analyzeGitHistory(settings.projectPath, since, now)

  if (gitAnalysis.commits.length === 0) {
    return {
      success: false,
      message: 'No commits found in the last 24 hours'
    }
  }

  // Get or update project context
  let context = await getProjectContext()
  const fullDiff = gitAnalysis.commits.map(c => c.diff).join('\n\n')

  context = await analyzeProjectFromCode(fullDiff, context || undefined)
  context.lastUpdated = now.toISOString()
  await saveProjectContext(context)

  // Get build in public plan and previous articles
  const plan = await getBuildInPublicPlan()
  const previousArticles = await getArticles()

  // Generate questions for the user
  const questions = await generateQuestions(gitAnalysis, context, previousArticles)

  // Generate initial draft articles (without user answers yet)
  const articles: { fr?: Article; en?: Article } = {}

  for (const lang of settings.languages) {
    try {
      const generated = await generateArticle(
        gitAnalysis,
        context,
        {}, // No answers yet
        plan,
        lang,
        settings.framework
      )

      articles[lang] = {
        id: `${now.toISOString().split('T')[0]}-${lang}`,
        title: generated.title,
        content: generated.content,
        lang,
        status: 'draft',
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        gitCommits: gitAnalysis.commits.map(c => c.hash),
        questions,
        answers: {}
      }
    } catch (error) {
      console.error(`Failed to generate ${lang} draft:`, error)
    }
  }

  // Save as today's drafts
  const dateStr = now.toISOString().split('T')[0] || new Date().toISOString().slice(0, 10)
  const generation: DailyGeneration = {
    date: dateStr,
    gitAnalysis,
    articles,
    questions
  }

  await saveDrafts(generation)

  // Notify user
  await notifyQuestionsWaiting(questions.length)

  return {
    success: true,
    commits: gitAnalysis.commits.length,
    questions: questions.length,
    drafts: Object.keys(articles).length
  }
})
