import { getDrafts } from '../../utils/storage'

export default defineEventHandler(async () => {
  const drafts = await getDrafts()

  if (!drafts) {
    return { questions: [], hasArticles: false }
  }

  return {
    questions: drafts.questions,
    hasArticles: !!(drafts.articles.fr || drafts.articles.en),
    date: drafts.date
  }
})
