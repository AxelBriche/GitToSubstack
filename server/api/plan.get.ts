import { getBuildInPublicPlan } from '../utils/storage'

export default defineEventHandler(async () => {
  return await getBuildInPublicPlan()
})
