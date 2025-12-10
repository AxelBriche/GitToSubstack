import { getArticles } from '../../utils/storage'

export default defineEventHandler(async () => {
  const articles = await getArticles()
  return articles
})
