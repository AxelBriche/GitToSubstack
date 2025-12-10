import { getArticle } from '../../utils/storage'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, message: 'Article ID required' })
  }

  const article = await getArticle(id)

  if (!article) {
    throw createError({ statusCode: 404, message: 'Article not found' })
  }

  return article
})
