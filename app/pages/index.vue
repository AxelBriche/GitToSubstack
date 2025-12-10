<script setup lang="ts">
interface Question {
  id: string
  text: string
  type: string
  answered: boolean
}

interface Article {
  id: string
  title: string
  content: string
  lang: 'fr' | 'en'
  status: 'draft' | 'ready' | 'scheduled' | 'published'
  createdAt: string
  updatedAt: string
  scheduledAt?: string
}

interface DraftsResponse {
  date: string | null
  articles: { fr?: Article; en?: Article }
  questions: Question[]
}

interface QuestionsResponse {
  questions: Question[]
  hasArticles: boolean
  date?: string
}

// Fetch data
const { data: articles, refresh: refreshArticles } = await useFetch<Article[]>('/api/articles')
const { data: drafts, refresh: refreshDrafts } = await useFetch<DraftsResponse>('/api/drafts')
const { data: questionsData } = await useFetch<QuestionsResponse>('/api/questions')

const pendingQuestions = computed(() => {
  return questionsData.value?.questions.filter(q => !q.answered) || []
})

const draftArticles = computed(() => {
  const list: Article[] = []
  if (drafts.value?.articles.fr) list.push(drafts.value.articles.fr)
  if (drafts.value?.articles.en) list.push(drafts.value.articles.en)
  return list
})

const publishedArticles = computed(() => {
  return articles.value?.filter(a => a.status !== 'draft') || []
})

// Generate new articles
const generating = ref(false)
const generateError = ref<string | null>(null)

async function generateArticles() {
  generating.value = true
  generateError.value = null

  try {
    await $fetch('/api/generate', { method: 'POST' })
    await refreshDrafts()
    await refreshArticles()
  } catch (error) {
    generateError.value = error instanceof Error ? error.message : 'Generation failed'
  } finally {
    generating.value = false
  }
}

// Status badge colors
function getStatusColor(status: string) {
  switch (status) {
    case 'draft': return 'warning'
    case 'ready': return 'info'
    case 'scheduled': return 'primary'
    case 'published': return 'success'
    default: return 'neutral'
  }
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  })
}
</script>

<template>
  <div class="min-h-screen bg-gray-50 dark:bg-gray-900">
    <!-- Header -->
    <UHeader :toggle="false">
      <template #left>
        <NuxtLink to="/" class="flex items-center gap-2">
          <UIcon name="i-lucide-file-text" class="w-6 h-6 text-primary" />
          <span class="font-bold text-lg">GitToSubstack</span>
        </NuxtLink>
      </template>

      <template #right>
        <UButton
          to="/plan"
          variant="ghost"
          icon="i-lucide-map"
          size="sm"
        >
          Plan
        </UButton>
        <UButton
          to="/settings"
          variant="ghost"
          icon="i-lucide-settings"
          size="sm"
        >
          Settings
        </UButton>
        <UColorModeButton size="sm" />
      </template>
    </UHeader>

    <div class="max-w-6xl mx-auto px-4 py-8">
      <!-- Questions Alert -->
      <UAlert
        v-if="pendingQuestions.length > 0"
        color="primary"
        variant="soft"
        icon="i-lucide-message-circle-question"
        class="mb-8"
      >
        <template #title>
          {{ pendingQuestions.length }} question(s) waiting for your answers
        </template>
        <template #description>
          Your answers will enrich today's articles with human context.
          <UButton
            to="/questions"
            size="sm"
            class="mt-2"
          >
            Answer questions
          </UButton>
        </template>
      </UAlert>

      <!-- Error Alert -->
      <UAlert
        v-if="generateError"
        color="error"
        variant="soft"
        icon="i-lucide-alert-circle"
        class="mb-8"
        :close-button="{ onClick: () => generateError = null }"
      >
        <template #title>Generation failed</template>
        <template #description>{{ generateError }}</template>
      </UAlert>

      <!-- Stats Cards -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <UCard>
          <div class="flex items-center gap-4">
            <div class="p-3 bg-primary-100 dark:bg-primary-900 rounded-lg">
              <UIcon name="i-lucide-edit-3" class="w-6 h-6 text-primary" />
            </div>
            <div>
              <div class="text-2xl font-bold">{{ draftArticles.length }}</div>
              <div class="text-sm text-gray-500">Drafts</div>
            </div>
          </div>
        </UCard>

        <UCard>
          <div class="flex items-center gap-4">
            <div class="p-3 bg-green-100 dark:bg-green-900 rounded-lg">
              <UIcon name="i-lucide-send" class="w-6 h-6 text-green-600" />
            </div>
            <div>
              <div class="text-2xl font-bold">{{ publishedArticles.length }}</div>
              <div class="text-sm text-gray-500">Published</div>
            </div>
          </div>
        </UCard>

        <UCard>
          <div class="flex items-center gap-4">
            <div class="p-3 bg-yellow-100 dark:bg-yellow-900 rounded-lg">
              <UIcon name="i-lucide-help-circle" class="w-6 h-6 text-yellow-600" />
            </div>
            <div>
              <div class="text-2xl font-bold">{{ pendingQuestions.length }}</div>
              <div class="text-sm text-gray-500">Questions</div>
            </div>
          </div>
        </UCard>
      </div>

      <!-- Generate Button -->
      <div class="flex justify-between items-center mb-6">
        <h2 class="text-xl font-semibold">Today's Articles</h2>
        <UButton
          icon="i-lucide-sparkles"
          :loading="generating"
          @click="generateArticles"
        >
          Generate from Git
        </UButton>
      </div>

      <!-- Draft Articles -->
      <div v-if="draftArticles.length > 0" class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <UCard
          v-for="article in draftArticles"
          :key="article.id"
          class="hover:shadow-lg transition-shadow"
        >
          <div class="flex items-start justify-between mb-3">
            <UBadge :color="getStatusColor(article.status)" variant="soft">
              {{ article.status }}
            </UBadge>
            <UBadge color="neutral" variant="outline">
              {{ article.lang.toUpperCase() }}
            </UBadge>
          </div>

          <h3 class="font-semibold text-lg mb-2 line-clamp-2">
            {{ article.title }}
          </h3>

          <p class="text-gray-500 text-sm mb-4 line-clamp-3">
            {{ article.content.substring(0, 200) }}...
          </p>

          <div class="flex items-center justify-between">
            <span class="text-xs text-gray-400">
              {{ formatDate(article.updatedAt) }}
            </span>
            <UButton
              :to="`/articles/${article.id}`"
              size="sm"
              variant="soft"
            >
              Edit
            </UButton>
          </div>
        </UCard>
      </div>

      <!-- Empty State -->
      <UCard v-else class="text-center py-12 mb-8">
        <UIcon name="i-lucide-inbox" class="w-12 h-12 mx-auto mb-4 text-gray-300" />
        <h3 class="text-lg font-medium mb-2">No articles yet</h3>
        <p class="text-gray-500 mb-4">
          Click "Generate from Git" to create articles from your recent commits.
        </p>
      </UCard>

      <!-- Published Articles -->
      <div v-if="publishedArticles.length > 0">
        <h2 class="text-xl font-semibold mb-4">Published</h2>
        <div class="space-y-3">
          <UCard
            v-for="article in publishedArticles"
            :key="article.id"
            class="hover:shadow-md transition-shadow"
          >
            <div class="flex items-center gap-4">
              <div class="flex-1">
                <div class="flex items-center gap-2 mb-1">
                  <UBadge :color="getStatusColor(article.status)" variant="soft" size="xs">
                    {{ article.status }}
                  </UBadge>
                  <UBadge color="neutral" variant="outline" size="xs">
                    {{ article.lang.toUpperCase() }}
                  </UBadge>
                </div>
                <h3 class="font-medium">{{ article.title }}</h3>
                <span class="text-xs text-gray-400">
                  {{ article.scheduledAt ? `Scheduled: ${formatDate(article.scheduledAt)}` : formatDate(article.createdAt) }}
                </span>
              </div>
              <UButton
                :to="`/articles/${article.id}`"
                size="sm"
                variant="ghost"
                icon="i-lucide-eye"
              />
            </div>
          </UCard>
        </div>
      </div>
    </div>
  </div>
</template>
