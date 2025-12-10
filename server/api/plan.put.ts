import { getBuildInPublicPlan, saveBuildInPublicPlan } from '../utils/storage'
import type { BuildInPublicPlan } from '../utils/types'

export default defineEventHandler(async (event) => {
  const body = await readBody<Partial<BuildInPublicPlan>>(event)
  const current = await getBuildInPublicPlan()

  const updated: BuildInPublicPlan = {
    ...current,
    ...body,
    lastUpdated: new Date().toISOString()
  }

  await saveBuildInPublicPlan(updated)

  return updated
})
