import { getSettings, saveSettings } from '../utils/storage'
import type { Settings } from '../utils/types'

export default defineEventHandler(async (event) => {
  const body = await readBody<Partial<Settings>>(event)
  const current = await getSettings()

  const updated: Settings = {
    ...current,
    ...body
  }

  await saveSettings(updated)

  return updated
})
