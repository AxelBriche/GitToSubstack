import { getDrafts } from '../utils/storage'

export default defineEventHandler(async () => {
  const drafts = await getDrafts()
  return drafts || { date: null, articles: {}, questions: [] }
})
