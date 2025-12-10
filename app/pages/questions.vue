<script setup lang="ts">
interface Question {
  id: string
  text: string
  type: 'context' | 'emotion' | 'vision' | 'target'
  answered: boolean
}

interface QuestionsResponse {
  questions: Question[]
  hasArticles: boolean
  date?: string
}

const { data, refresh } = await useFetch<QuestionsResponse>('/api/questions')
const router = useRouter()

const answers = ref<Record<string, string>>({})
const submitting = ref(false)
const error = ref<string | null>(null)

const questions = computed(() => data.value?.questions || [])
const pendingQuestions = computed(() => questions.value.filter(q => !q.answered))

// Pre-fill answers object
watch(questions, (qs) => {
  for (const q of qs) {
    if (!answers.value[q.text]) {
      answers.value[q.text] = ''
    }
  }
}, { immediate: true })

const allAnswered = computed(() => {
  return pendingQuestions.value.every(q => answers.value[q.text]?.trim())
})

async function submitAnswers() {
  if (!allAnswered.value) return

  submitting.value = true
  error.value = null

  try {
    await $fetch('/api/questions/answer', {
      method: 'POST',
      body: { answers: answers.value }
    })

    await refresh()
    router.push('/')
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Failed to submit answers'
  } finally {
    submitting.value = false
  }
}

function getQuestionIcon(type: string) {
  switch (type) {
    case 'context': return 'i-lucide-info'
    case 'emotion': return 'i-lucide-heart'
    case 'vision': return 'i-lucide-telescope'
    case 'target': return 'i-lucide-target'
    default: return 'i-lucide-help-circle'
  }
}

function getQuestionColor(type: string) {
  switch (type) {
    case 'context': return 'info'
    case 'emotion': return 'error'
    case 'vision': return 'primary'
    case 'target': return 'success'
    default: return 'neutral'
  }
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

    <div class="max-w-2xl mx-auto px-4 py-8">
      <div class="text-center mb-8">
        <h1 class="text-2xl font-bold mb-2">Enrich Your Article</h1>
        <p class="text-gray-500">
          Your answers help the AI write more authentic, valuable content.
        </p>
      </div>

      <UAlert
        v-if="error"
        color="error"
        variant="soft"
        icon="i-lucide-alert-circle"
        class="mb-6"
        :close-button="{ onClick: () => error = null }"
      >
        <template #title>Error</template>
        <template #description>{{ error }}</template>
      </UAlert>

      <div v-if="pendingQuestions.length === 0" class="text-center py-12">
        <UIcon name="i-lucide-check-circle" class="w-16 h-16 mx-auto mb-4 text-green-500" />
        <h2 class="text-xl font-medium mb-2">All questions answered!</h2>
        <p class="text-gray-500 mb-4">Your articles have been enriched with your context.</p>
        <UButton to="/" icon="i-lucide-arrow-left">
          Back to Dashboard
        </UButton>
      </div>

      <form v-else @submit.prevent="submitAnswers" class="space-y-6">
        <UCard
          v-for="(question, index) in pendingQuestions"
          :key="question.id"
        >
          <div class="flex items-start gap-3 mb-4">
            <div
              class="p-2 rounded-lg"
              :class="`bg-${getQuestionColor(question.type)}-100 dark:bg-${getQuestionColor(question.type)}-900`"
            >
              <UIcon
                :name="getQuestionIcon(question.type)"
                class="w-5 h-5"
                :class="`text-${getQuestionColor(question.type)}-600`"
              />
            </div>
            <div class="flex-1">
              <div class="flex items-center gap-2 mb-1">
                <span class="text-sm font-medium text-gray-500">
                  Question {{ index + 1 }}/{{ pendingQuestions.length }}
                </span>
                <UBadge
                  :color="getQuestionColor(question.type)"
                  variant="soft"
                  size="xs"
                >
                  {{ question.type }}
                </UBadge>
              </div>
              <h3 class="font-medium text-lg">{{ question.text }}</h3>
            </div>
          </div>

          <UTextarea
            v-model="answers[question.text]"
            placeholder="Your answer..."
            :rows="4"
            autoresize
          />
        </UCard>

        <div class="flex justify-end gap-3">
          <UButton
            to="/"
            variant="ghost"
          >
            Skip for now
          </UButton>
          <UButton
            type="submit"
            :disabled="!allAnswered"
            :loading="submitting"
            icon="i-lucide-sparkles"
          >
            Regenerate Articles
          </UButton>
        </div>
      </form>
    </div>
  </div>
</template>
