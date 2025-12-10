import { getArticle, saveArticle } from '../../utils/storage'
import { publishToSubstack, getOptimalPublishTime } from '../../utils/resend'
import { notifyArticlePublished } from '../../utils/notify'

interface PublishRequest {
  id: string
  scheduledAt?: string
}

export default defineEventHandler(async (event) => {
  const body = await readBody<PublishRequest>(event)

  if (!body.id) {
    throw createError({ statusCode: 400, message: 'Article ID required' })
  }

  const article = await getArticle(body.id)

  if (!article) {
    throw createError({ statusCode: 404, message: 'Article not found' })
  }

  // Determine publish time
  const scheduledAt = body.scheduledAt
    ? new Date(body.scheduledAt)
    : getOptimalPublishTime(article.lang)

  try {
    const result = await publishToSubstack(
      { title: article.title, content: article.content },
      scheduledAt
    )

    // Update article status
    article.status = 'scheduled'
    article.scheduledAt = scheduledAt.toISOString()
    article.updatedAt = new Date().toISOString()

    await saveArticle(article)

    // Notify
    await notifyArticlePublished(article.title, article.lang)

    return {
      success: true,
      emailId: result.id,
      scheduledAt: scheduledAt.toISOString()
    }
  } catch (error) {
    throw createError({
      statusCode: 500,
      message: `Failed to publish: ${error instanceof Error ? error.message : 'Unknown error'}`
    })
  }
})
