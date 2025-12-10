<script setup lang="ts">
interface Phase {
  name: string
  description: string
  status: 'upcoming' | 'current' | 'completed'
  suggestedAngles: string[]
}

interface NarrativeArc {
  title: string
  articles: string[]
  theme: string
}

interface BuildInPublicPlan {
  currentPhase: string
  phases: Phase[]
  narrativeArcs: NarrativeArc[]
  lastUpdated: string
}

interface ProjectContext {
  name: string
  description: string
  target: string
  vision: string
  features: { name: string; description: string; status: string }[]
  techStack: string[]
  lastUpdated: string
  initialized?: boolean
}

const { data: plan, refresh: refreshPlan } = await useFetch<BuildInPublicPlan>('/api/plan')
const { data: context } = await useFetch<ProjectContext>('/api/context')

const saving = ref(false)

async function updatePhaseStatus(phaseName: string, status: Phase['status']) {
  if (!plan.value) return

  saving.value = true
  try {
    const updatedPhases = plan.value.phases.map(p => ({
      ...p,
      status: p.name === phaseName ? status : p.status
    }))

    // Update current phase
    const currentPhase = updatedPhases.find(p => p.status === 'current')?.name || phaseName

    await $fetch('/api/plan', {
      method: 'PUT',
      body: {
        phases: updatedPhases,
        currentPhase
      }
    })

    await refreshPlan()
  } finally {
    saving.value = false
  }
}

function getPhaseIcon(status: string) {
  switch (status) {
    case 'completed': return 'i-lucide-check-circle'
    case 'current': return 'i-lucide-play-circle'
    case 'upcoming': return 'i-lucide-circle'
    default: return 'i-lucide-circle'
  }
}

function getPhaseColor(status: string) {
  switch (status) {
    case 'completed': return 'success'
    case 'current': return 'primary'
    case 'upcoming': return 'neutral'
    default: return 'neutral'
  }
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
}
</script>

<template>
  <div class="min-h-screen bg-gray-50 dark:bg-gray-900">
    <UHeader :toggle="false">
      <template #left>
        <UButton
          to="/"
          variant="ghost"
          icon="i-lucide-arrow-left"
          size="sm"
        >
          Back
        </UButton>
      </template>

      <template #right>
        <UColorModeButton size="sm" />
      </template>
    </UHeader>

    <div class="max-w-4xl mx-auto px-4 py-8">
      <div class="flex items-center justify-between mb-8">
        <div>
          <h1 class="text-2xl font-bold">Build in Public Plan</h1>
          <p class="text-gray-500">Your editorial roadmap and narrative arcs</p>
        </div>
        <UBadge v-if="plan?.lastUpdated" color="neutral" variant="soft">
          Updated {{ formatDate(plan.lastUpdated) }}
        </UBadge>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <!-- Project Context -->
        <div class="lg:col-span-1">
          <UCard>
            <template #header>
              <div class="flex items-center gap-2">
                <UIcon name="i-lucide-info" class="w-5 h-5" />
                <h2 class="font-semibold">Project Context</h2>
              </div>
            </template>

            <div v-if="context && !('initialized' in context && !context.initialized)" class="space-y-4">
              <div>
                <div class="text-sm text-gray-500 mb-1">Name</div>
                <div class="font-medium">{{ context.name }}</div>
              </div>

              <div>
                <div class="text-sm text-gray-500 mb-1">Description</div>
                <div class="text-sm">{{ context.description }}</div>
              </div>

              <div>
                <div class="text-sm text-gray-500 mb-1">Target</div>
                <div class="text-sm">{{ context.target }}</div>
              </div>

              <div>
                <div class="text-sm text-gray-500 mb-1">Vision</div>
                <div class="text-sm">{{ context.vision }}</div>
              </div>

              <div v-if="context.features?.length">
                <div class="text-sm text-gray-500 mb-2">Features</div>
                <div class="space-y-1">
                  <div
                    v-for="feature in context.features"
                    :key="feature.name"
                    class="text-sm flex items-center gap-2"
                  >
                    <UIcon
                      :name="feature.status === 'done' ? 'i-lucide-check' : 'i-lucide-circle'"
                      class="w-3 h-3"
                      :class="feature.status === 'done' ? 'text-green-500' : 'text-gray-400'"
                    />
                    {{ feature.name }}
                  </div>
                </div>
              </div>
            </div>

            <div v-else class="text-center py-8 text-gray-500">
              <UIcon name="i-lucide-file-question" class="w-8 h-8 mx-auto mb-2" />
              <p>No context yet</p>
              <p class="text-sm">Generate articles to build context</p>
            </div>
          </UCard>
        </div>

        <!-- Phases & Narrative -->
        <div class="lg:col-span-2 space-y-6">
          <!-- Phases -->
          <UCard>
            <template #header>
              <div class="flex items-center gap-2">
                <UIcon name="i-lucide-route" class="w-5 h-5" />
                <h2 class="font-semibold">Phases</h2>
              </div>
            </template>

            <div class="space-y-4">
              <div
                v-for="phase in plan?.phases"
                :key="phase.name"
                class="border border-gray-200 dark:border-gray-700 rounded-lg p-4"
                :class="{
                  'border-primary-500 bg-primary-50 dark:bg-primary-900/20': phase.status === 'current'
                }"
              >
                <div class="flex items-start justify-between mb-2">
                  <div class="flex items-center gap-2">
                    <UIcon
                      :name="getPhaseIcon(phase.status)"
                      class="w-5 h-5"
                      :class="`text-${getPhaseColor(phase.status)}-500`"
                    />
                    <h3 class="font-medium capitalize">{{ phase.name }}</h3>
                    <UBadge :color="getPhaseColor(phase.status)" variant="soft" size="xs">
                      {{ phase.status }}
                    </UBadge>
                  </div>

                  <UDropdownMenu
                    :items="[
                      [
                        { label: 'Set as Current', icon: 'i-lucide-play', click: () => updatePhaseStatus(phase.name, 'current') },
                        { label: 'Mark Completed', icon: 'i-lucide-check', click: () => updatePhaseStatus(phase.name, 'completed') },
                        { label: 'Set Upcoming', icon: 'i-lucide-clock', click: () => updatePhaseStatus(phase.name, 'upcoming') }
                      ]
                    ]"
                  >
                    <UButton
                      variant="ghost"
                      icon="i-lucide-more-horizontal"
                      size="xs"
                      :loading="saving"
                    />
                  </UDropdownMenu>
                </div>

                <p class="text-sm text-gray-500 mb-3">{{ phase.description }}</p>

                <div v-if="phase.suggestedAngles?.length" class="flex flex-wrap gap-2">
                  <UBadge
                    v-for="angle in phase.suggestedAngles"
                    :key="angle"
                    color="neutral"
                    variant="outline"
                    size="xs"
                  >
                    {{ angle }}
                  </UBadge>
                </div>
              </div>
            </div>
          </UCard>

          <!-- Narrative Arcs -->
          <UCard>
            <template #header>
              <div class="flex items-center gap-2">
                <UIcon name="i-lucide-bookmark" class="w-5 h-5" />
                <h2 class="font-semibold">Narrative Arcs</h2>
              </div>
            </template>

            <div v-if="plan?.narrativeArcs?.length" class="space-y-4">
              <div
                v-for="arc in plan.narrativeArcs"
                :key="arc.title"
                class="border border-gray-200 dark:border-gray-700 rounded-lg p-4"
              >
                <h3 class="font-medium mb-1">{{ arc.title }}</h3>
                <p class="text-sm text-gray-500 mb-2">{{ arc.theme }}</p>
                <div class="text-xs text-gray-400">
                  {{ arc.articles.length }} article(s)
                </div>
              </div>
            </div>

            <div v-else class="text-center py-8 text-gray-500">
              <UIcon name="i-lucide-book-open" class="w-8 h-8 mx-auto mb-2" />
              <p>No narrative arcs yet</p>
              <p class="text-sm">They will emerge as you publish articles</p>
            </div>
          </UCard>
        </div>
      </div>
    </div>
  </div>
</template>
