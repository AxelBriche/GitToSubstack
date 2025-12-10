import { getSettings } from '../utils/storage'

export default defineEventHandler(async () => {
  return await getSettings()
})
