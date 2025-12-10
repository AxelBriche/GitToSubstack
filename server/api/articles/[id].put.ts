import { getArticle, saveArticle } from '../../utils/storage'
import type { Article } from '../../utils/types'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  const body = await readBody<Partial<Article>>(event)

  if (!id) {
    throw createError({ statusCode: 400, message: 'Article ID required' })
  }

  const existing = await getArticle(id)

  if (!existing) {
    throw createError({ statusCode: 404, message: 'Article not found' })
  }

  const updated: Article = {
    ...existing,
    ...body,
    id: existing.id, // Prevent ID change
    updatedAt: new Date().toISOString()
  }

  await saveArticle(updated)

  return updated
})
