<script setup lang="ts">
interface Settings {
  projectPath: string
  substackEmail: string
  languages: ('fr' | 'en')[]
  generationTime: string
  publishTimes: {
    weekday: string
    weekend: string
  }
  ollamaModel: string
  framework: string
}

const { data: settings, refresh } = await useFetch<Settings>('/api/settings')

const form = ref<Settings>({
  projectPath: '',
  substackEmail: '',
  languages: ['fr', 'en'],
  generationTime: '04:00',
  publishTimes: {
    weekday: '10:00',
    weekend: '09:00'
  },
  ollamaModel: 'mistral',
  framework: ''
})

// Sync form with fetched settings
watch(settings, (s) => {
  if (s) {
    form.value = { ...s }
  }
}, { immediate: true })

const saving = ref(false)
const saved = ref(false)
const error = ref<string | null>(null)

async function saveSettings() {
  saving.value = true
  saved.value = false
  error.value = null

  try {
    await $fetch('/api/settings', {
      method: 'PUT',
      body: form.value
    })
    saved.value = true
    await refresh()
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Failed to save settings'
  } finally {
    saving.value = false
  }
}

const frEnabled = computed({
  get: () => form.value.languages.includes('fr'),
  set: (val: boolean) => {
    if (val && !form.value.languages.includes('fr')) {
      form.value.languages.push('fr')
    } else if (!val) {
      form.value.languages = form.value.languages.filter(l => l !== 'fr')
    }
  }
})

const enEnabled = computed({
  get: () => form.value.languages.includes('en'),
  set: (val: boolean) => {
    if (val && !form.value.languages.includes('en')) {
      form.value.languages.push('en')
    } else if (!val) {
      form.value.languages = form.value.languages.filter(l => l !== 'en')
    }
  }
})

// Test Ollama connection
const testingOllama = ref(false)
const ollamaStatus = ref<'idle' | 'success' | 'error'>('idle')

async function testOllama() {
  testingOllama.value = true
  ollamaStatus.value = 'idle'

  try {
    const response = await fetch('http://localhost:11434/api/tags')
    if (response.ok) {
      ollamaStatus.value = 'success'
    } else {
      ollamaStatus.value = 'error'
    }
  } catch {
    ollamaStatus.value = 'error'
  } finally {
    testingOllama.value = false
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
      <h1 class="text-2xl font-bold mb-8">Settings</h1>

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

      <UAlert
        v-if="saved"
        color="success"
        variant="soft"
        icon="i-lucide-check-circle"
        class="mb-6"
      >
        <template #title>Settings saved</template>
      </UAlert>

      <form @submit.prevent="saveSettings" class="space-y-8">
        <!-- Project Configuration -->
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-folder-git-2" class="w-5 h-5" />
              <h2 class="font-semibold">Project Configuration</h2>
            </div>
          </template>

          <div class="space-y-4">
            <UFormField label="Project Path" required>
              <UInput
                v-model="form.projectPath"
                placeholder="/Users/you/projects/my-app"
                icon="i-lucide-folder"
              />
              <template #hint>
                Absolute path to the git repository to monitor
              </template>
            </UFormField>
          </div>
        </UCard>

        <!-- Substack Configuration -->
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-mail" class="w-5 h-5" />
              <h2 class="font-semibold">Substack Configuration</h2>
            </div>
          </template>

          <div class="space-y-4">
            <UFormField label="Substack Email" required>
              <UInput
                v-model="form.substackEmail"
                type="email"
                placeholder="your-publication@substack.com"
                icon="i-lucide-at-sign"
              />
              <template #hint>
                Your Substack publication email address for posting
              </template>
            </UFormField>

            <UFormField label="Languages">
              <div class="flex gap-4">
                <UCheckbox
                  v-model="frEnabled"
                  label="French"
                />
                <UCheckbox
                  v-model="enEnabled"
                  label="English"
                />
              </div>
            </UFormField>
          </div>
        </UCard>

        <!-- Scheduling -->
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-clock" class="w-5 h-5" />
              <h2 class="font-semibold">Scheduling</h2>
            </div>
          </template>

          <div class="space-y-4">
            <UFormField label="Generation Time">
              <UInput
                v-model="form.generationTime"
                type="time"
              />
              <template #hint>
                Time when articles are generated from git commits (daily)
              </template>
            </UFormField>

            <div class="grid grid-cols-2 gap-4">
              <UFormField label="Publish Time (Weekday)">
                <UInput
                  v-model="form.publishTimes.weekday"
                  type="time"
                />
              </UFormField>

              <UFormField label="Publish Time (Weekend)">
                <UInput
                  v-model="form.publishTimes.weekend"
                  type="time"
                />
              </UFormField>
            </div>
          </div>
        </UCard>

        <!-- AI Configuration -->
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-brain" class="w-5 h-5" />
              <h2 class="font-semibold">AI Configuration</h2>
            </div>
          </template>

          <div class="space-y-4">
            <UFormField label="Ollama Model">
              <div class="flex gap-2">
                <UInput
                  v-model="form.ollamaModel"
                  placeholder="mistral"
                  class="flex-1"
                />
                <UButton
                  variant="soft"
                  :loading="testingOllama"
                  @click="testOllama"
                >
                  Test
                </UButton>
              </div>
              <template #hint>
                <span v-if="ollamaStatus === 'success'" class="text-green-500">
                  Ollama connected
                </span>
                <span v-else-if="ollamaStatus === 'error'" class="text-red-500">
                  Ollama not reachable. Make sure it's running.
                </span>
                <span v-else>
                  Model name to use with Ollama (e.g., mistral, llama2)
                </span>
              </template>
            </UFormField>
          </div>
        </UCard>

        <!-- Article Framework -->
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-layout-template" class="w-5 h-5" />
              <h2 class="font-semibold">Article Framework</h2>
            </div>
          </template>

          <UFormField label="Writing Guidelines">
            <UTextarea
              v-model="form.framework"
              :rows="15"
              placeholder="Instructions for the AI on how to write articles..."
              class="font-mono text-sm"
            />
            <template #hint>
              Markdown instructions that guide the AI in generating articles
            </template>
          </UFormField>
        </UCard>

        <!-- Submit -->
        <div class="flex justify-end">
          <UButton
            type="submit"
            :loading="saving"
            icon="i-lucide-save"
            size="lg"
          >
            Save Settings
          </UButton>
        </div>
      </form>
    </div>
  </div>
</template>
