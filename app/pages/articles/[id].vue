<script setup lang="ts">
import type { Editor } from '@tiptap/core'
import { Emoji } from '@tiptap/extension-emoji'
import TextAlign from '@tiptap/extension-text-align'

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

const route = useRoute()
const router = useRouter()
const id = route.params.id as string

const { data: article, refresh } = await useFetch<Article>(`/api/articles/${id}`)

if (!article.value) {
  throw createError({ statusCode: 404, message: 'Article not found' })
}

const content = ref(article.value.content)
const title = ref(article.value.title)
const saving = ref(false)
const publishing = ref(false)
const saved = ref(false)
const showPublishModal = ref(false)
const scheduledTime = ref('')

// Editor extensions
const extensions = computed(() => [
  Emoji,
  TextAlign.configure({
    types: ['heading', 'paragraph']
  })
])

// Watch for changes
watch([content, title], () => {
  saved.value = false
})

// Auto-save debounced
const saveTimeout = ref<ReturnType<typeof setTimeout> | null>(null)
watch([content, title], () => {
  if (saveTimeout.value) clearTimeout(saveTimeout.value)
  saveTimeout.value = setTimeout(saveArticle, 2000)
})

async function saveArticle() {
  if (saving.value) return

  saving.value = true
  try {
    await $fetch(`/api/articles/${id}`, {
      method: 'PUT',
      body: {
        title: title.value,
        content: content.value,
        status: article.value?.status === 'draft' ? 'ready' : article.value?.status
      }
    })
    saved.value = true
    await refresh()
  } finally {
    saving.value = false
  }
}

async function publishArticle() {
  publishing.value = true
  try {
    await $fetch('/api/articles/publish', {
      method: 'POST',
      body: {
        id,
        scheduledAt: scheduledTime.value || undefined
      }
    })
    showPublishModal.value = false
    await refresh()
  } finally {
    publishing.value = false
  }
}

async function deleteArticle() {
  if (!confirm('Are you sure you want to delete this article?')) return

  await $fetch(`/api/articles/${id}`, { method: 'DELETE' })
  router.push('/')
}

function getStatusColor(status: string) {
  switch (status) {
    case 'draft': return 'warning'
    case 'ready': return 'info'
    case 'scheduled': return 'primary'
    case 'published': return 'success'
    default: return 'neutral'
  }
}

// Set default scheduled time to optimal time
onMounted(() => {
  const now = new Date()
  const dayOfWeek = now.getDay()
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6
  const targetHour = isWeekend ? 9 : 10

  const scheduled = new Date(now)
  scheduled.setHours(targetHour, 0, 0, 0)
  if (scheduled <= now) {
    scheduled.setDate(scheduled.getDate() + 1)
  }

  scheduledTime.value = scheduled.toISOString().slice(0, 16)
})

const { items: emojiItems } = useEditorEmojis()
const { items: suggestionItems } = useEditorSuggestions({})
const { toolbarItems, bubbleToolbarItems } = useEditorToolbar({})
</script>

<template>
  <div class="min-h-screen bg-gray-50 dark:bg-gray-900">
    <UHeader :toggle="false" :ui="{ container: 'sm:px-6!' }">
      <template #left>
        <UButton
          to="/"
          variant="ghost"
          icon="i-lucide-arrow-left"
          size="sm"
        >
          Back
        </UButton>

        <USeparator orientation="vertical" class="h-6 mx-2" />

        <div class="flex items-center gap-2">
          <UBadge :color="getStatusColor(article?.status || 'draft')" variant="soft">
            {{ article?.status }}
          </UBadge>
          <UBadge color="neutral" variant="outline">
            {{ article?.lang.toUpperCase() }}
          </UBadge>
        </div>
      </template>

      <template #right>
        <div class="flex items-center gap-2">
          <span v-if="saving" class="text-sm text-gray-500 flex items-center gap-1">
            <UIcon name="i-lucide-loader-2" class="w-4 h-4 animate-spin" />
            Saving...
          </span>
          <span v-else-if="saved" class="text-sm text-green-500 flex items-center gap-1">
            <UIcon name="i-lucide-check" class="w-4 h-4" />
            Saved
          </span>

          <UButton
            variant="ghost"
            color="error"
            icon="i-lucide-trash-2"
            size="sm"
            @click="deleteArticle"
          />

          <UButton
            variant="soft"
            icon="i-lucide-save"
            size="sm"
            :loading="saving"
            @click="saveArticle"
          >
            Save
          </UButton>

          <UButton
            icon="i-lucide-send"
            size="sm"
            :disabled="article?.status === 'published'"
            @click="showPublishModal = true"
          >
            Publish
          </UButton>
        </div>
      </template>
    </UHeader>

    <div class="max-w-4xl mx-auto px-4 py-8">
      <!-- Title -->
      <input
        v-model="title"
        type="text"
        placeholder="Article title..."
        class="w-full text-3xl font-bold bg-transparent border-none outline-none mb-6 placeholder:text-gray-300"
      >

      <!-- Editor -->
      <UEditor
        v-slot="{ editor }"
        v-model="content"
        content-type="markdown"
        :extensions="extensions"
        placeholder="Write your article..."
        class="min-h-[500px]"
        :ui="{
          base: 'bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700',
          content: 'p-6 prose dark:prose-invert max-w-none'
        }"
      >
        <UEditorToolbar
          :editor="editor"
          :items="toolbarItems"
          class="border-b border-gray-200 dark:border-gray-700"
        />

        <UEditorToolbar
          :editor="editor"
          :items="bubbleToolbarItems"
          layout="bubble"
          :should-show="({ editor: e, view, state }: any) => {
            const { selection } = state
            return view.hasFocus() && !selection.empty
          }"
        />

        <UEditorEmojiMenu
          :editor="editor"
          :items="emojiItems"
        />
        <UEditorSuggestionMenu
          :editor="editor"
          :items="suggestionItems"
        />
      </UEditor>
    </div>

    <!-- Publish Modal -->
    <UModal v-model:open="showPublishModal">
      <template #content>
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-send" class="w-5 h-5" />
              <h3 class="font-semibold">Schedule Publication</h3>
            </div>
          </template>

          <div class="space-y-4">
            <p class="text-gray-500">
              Choose when to publish this article to Substack.
            </p>

            <UFormField label="Scheduled time">
              <input
                v-model="scheduledTime"
                type="datetime-local"
                class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
              >
            </UFormField>

            <UAlert
              color="info"
              variant="soft"
              icon="i-lucide-info"
            >
              <template #description>
                Optimal times: Weekdays 10:00, Weekends 9:00
              </template>
            </UAlert>
          </div>

          <template #footer>
            <div class="flex justify-end gap-3">
              <UButton
                variant="ghost"
                @click="showPublishModal = false"
              >
                Cancel
              </UButton>
              <UButton
                :loading="publishing"
                icon="i-lucide-send"
                @click="publishArticle"
              >
                Schedule
              </UButton>
            </div>
          </template>
        </UCard>
      </template>
    </UModal>
  </div>
</template>
