import { deleteArticle } from '../../utils/storage'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, message: 'Article ID required' })
  }

  await deleteArticle(id)

  return { success: true }
})
