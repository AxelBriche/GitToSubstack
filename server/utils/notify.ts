import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

export interface NotificationOptions {
  title: string
  message: string
  subtitle?: string
  sound?: boolean
  openUrl?: string
}

export async function sendMacNotification(options: NotificationOptions): Promise<void> {
  const { title, message, subtitle, sound = true, openUrl } = options

  // Build AppleScript command
  let script = `display notification "${escapeForAppleScript(message)}"`
  script += ` with title "${escapeForAppleScript(title)}"`

  if (subtitle) {
    script += ` subtitle "${escapeForAppleScript(subtitle)}"`
  }

  if (sound) {
    script += ' sound name "default"'
  }

  try {
    await execAsync(`osascript -e '${script}'`)

    // If openUrl is provided, also try terminal-notifier for clickable notification
    if (openUrl) {
      await sendTerminalNotification({ ...options, openUrl })
    }
  } catch (error) {
    console.error('Failed to send notification via osascript:', error)
    // Fallback to terminal-notifier
    await sendTerminalNotification(options)
  }
}

async function sendTerminalNotification(options: NotificationOptions): Promise<void> {
  const { title, message, subtitle, openUrl } = options

  let command = `terminal-notifier -title "${escapeForShell(title)}" -message "${escapeForShell(message)}"`

  if (subtitle) {
    command += ` -subtitle "${escapeForShell(subtitle)}"`
  }

  if (openUrl) {
    command += ` -open "${escapeForShell(openUrl)}"`
  }

  command += ' -sender com.apple.Terminal'

  try {
    await execAsync(command)
  } catch (error) {
    // terminal-notifier might not be installed, that's ok
    console.warn('terminal-notifier not available:', error)
  }
}

function escapeForAppleScript(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
}

function escapeForShell(str: string): string {
  return str.replace(/"/g, '\\"')
}

// Notification types for the app
export async function notifyArticlesReady(count: number): Promise<void> {
  await sendMacNotification({
    title: 'GitToSubstack',
    message: `${count} article(s) ready for review`,
    subtitle: 'Questions waiting for your answers',
    openUrl: 'http://localhost:3000'
  })
}

export async function notifyQuestionsWaiting(count: number): Promise<void> {
  await sendMacNotification({
    title: 'GitToSubstack',
    message: `${count} question(s) to enrich your article`,
    subtitle: 'Your input will make the article better',
    openUrl: 'http://localhost:3000/questions'
  })
}

export async function notifyArticlePublished(title: string, lang: 'fr' | 'en'): Promise<void> {
  await sendMacNotification({
    title: 'GitToSubstack',
    message: `Published: ${title}`,
    subtitle: lang === 'fr' ? 'Article publié' : 'Article published',
    sound: true
  })
}

export async function notifyGenerationComplete(): Promise<void> {
  await sendMacNotification({
    title: 'GitToSubstack',
    message: 'Daily generation complete',
    subtitle: 'Articles ready for review',
    openUrl: 'http://localhost:3000'
  })
}
