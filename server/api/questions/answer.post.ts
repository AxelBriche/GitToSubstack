import { getDrafts, saveDrafts, saveArticle, getProjectContext, getBuildInPublicPlan, getSettings } from '../../utils/storage'
import { generateArticle } from '../../utils/ollama'
import type { Article } from '../../utils/types'

interface AnswerRequest {
  answers: Record<string, string>
}

export default defineEventHandler(async (event) => {
  const body = await readBody<AnswerRequest>(event)

  if (!body.answers || Object.keys(body.answers).length === 0) {
    throw createError({ statusCode: 400, message: 'Answers required' })
  }

  const drafts = await getDrafts()

  if (!drafts) {
    throw createError({ statusCode: 404, message: 'No pending drafts' })
  }

  const context = await getProjectContext()
  const plan = await getBuildInPublicPlan()
  const settings = await getSettings()

  if (!context) {
    throw createError({ statusCode: 400, message: 'Project context not initialized' })
  }

  // Mark questions as answered
  for (const question of drafts.questions) {
    if (body.answers[question.text]) {
      question.answered = true
    }
  }

  // Regenerate articles with answers
  const generatedArticles: Article[] = []

  for (const lang of settings.languages) {
    try {
      const generated = await generateArticle(
        drafts.gitAnalysis,
        context,
        body.answers,
        plan,
        lang,
        settings.framework
      )

      const article: Article = {
        id: `${drafts.date}-${lang}`,
        title: generated.title,
        content: generated.content,
        lang,
        status: 'ready',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        gitCommits: drafts.gitAnalysis.commits.map(c => c.hash),
        questions: drafts.questions,
        answers: body.answers
      }

      await saveArticle(article)
      generatedArticles.push(article)

      // Update drafts
      if (lang === 'fr') drafts.articles.fr = article
      if (lang === 'en') drafts.articles.en = article
    } catch (error) {
      console.error(`Failed to generate ${lang} article:`, error)
    }
  }

  await saveDrafts(drafts)

  return {
    success: true,
    articles: generatedArticles
  }
})
