import { getProjectContext } from '../utils/storage'

export default defineEventHandler(async () => {
  const context = await getProjectContext()
  return context || { initialized: false }
})
