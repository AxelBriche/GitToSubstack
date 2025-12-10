import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { exec } from 'child_process'

// Mock child_process
vi.mock('child_process', () => ({
  exec: vi.fn((cmd: string, callback?: (error: Error | null, stdout: string, stderr: string) => void) => {
    if (callback) callback(null, '', '')
    return { on: vi.fn() }
  })
}))

describe('Notify Utils - Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('AppleScript Notification Builder', () => {
    const escapeForAppleScript = (str: string): string => {
      return str
        .replace(/\\/g, '\\\\')
        .replace(/"/g, '\\"')
        .replace(/'/g, "\\'")
    }

    const buildAppleScriptCommand = (options: {
      title: string
      message: string
      subtitle?: string
      sound?: boolean
    }): string => {
      let script = `display notification "${escapeForAppleScript(options.message)}" with title "${escapeForAppleScript(options.title)}"`

      if (options.subtitle) {
        script += ` subtitle "${escapeForAppleScript(options.subtitle)}"`
      }

      if (options.sound) {
        script += ' sound name "Glass"'
      }

      return `osascript -e '${script}'`
    }

    it('should escape double quotes correctly', () => {
      const escaped = escapeForAppleScript('Test "quoted" text')
      expect(escaped).toBe('Test \\"quoted\\" text')
    })

    it('should escape single quotes correctly', () => {
      const escaped = escapeForAppleScript("It's working")
      expect(escaped).toBe("It\\'s working")
    })

    it('should escape backslashes correctly', () => {
      const escaped = escapeForAppleScript('Path\\to\\file')
      expect(escaped).toBe('Path\\\\to\\\\file')
    })

    it('should handle complex strings with multiple special chars', () => {
      const escaped = escapeForAppleScript('Test "quote" and \'apostrophe\' with\\backslash')
      expect(escaped).toContain('\\"quote\\"')
      expect(escaped).toContain("\\'apostrophe\\'")
      expect(escaped).toContain('\\\\backslash')
    })

    it('should build basic notification command', () => {
      const cmd = buildAppleScriptCommand({
        title: 'GitToSubstack',
        message: 'Article ready'
      })

      expect(cmd).toBe('osascript -e \'display notification "Article ready" with title "GitToSubstack"\'')
    })

    it('should include subtitle when provided', () => {
      const cmd = buildAppleScriptCommand({
        title: 'GitToSubstack',
        message: 'Article ready',
        subtitle: '2 questions waiting'
      })

      expect(cmd).toContain('subtitle "2 questions waiting"')
    })

    it('should include sound when enabled', () => {
      const cmd = buildAppleScriptCommand({
        title: 'GitToSubstack',
        message: 'Article ready',
        sound: true
      })

      expect(cmd).toContain('sound name "Glass"')
    })

    it('should build complete command with all options', () => {
      const cmd = buildAppleScriptCommand({
        title: 'GitToSubstack',
        message: 'Your daily articles are ready',
        subtitle: '3 questions to answer',
        sound: true
      })

      expect(cmd).toContain('osascript')
      expect(cmd).toContain('display notification')
      expect(cmd).toContain('Your daily articles are ready')
      expect(cmd).toContain('with title "GitToSubstack"')
      expect(cmd).toContain('subtitle "3 questions to answer"')
      expect(cmd).toContain('sound name "Glass"')
    })
  })

  describe('terminal-notifier Command Builder', () => {
    const buildTerminalNotifierCommand = (options: {
      title: string
      message: string
      subtitle?: string
      openUrl?: string
      group?: string
    }): string => {
      const parts = ['terminal-notifier']

      parts.push(`-title "${options.title}"`)
      parts.push(`-message "${options.message}"`)

      if (options.subtitle) {
        parts.push(`-subtitle "${options.subtitle}"`)
      }

      if (options.openUrl) {
        parts.push(`-open "${options.openUrl}"`)
      }

      if (options.group) {
        parts.push(`-group "${options.group}"`)
      }

      // Always activate Terminal on click for GitToSubstack
      parts.push('-activate com.apple.Terminal')

      return parts.join(' ')
    }

    it('should build basic terminal-notifier command', () => {
      const cmd = buildTerminalNotifierCommand({
        title: 'GitToSubstack',
        message: 'Article ready'
      })

      expect(cmd).toContain('terminal-notifier')
      expect(cmd).toContain('-title "GitToSubstack"')
      expect(cmd).toContain('-message "Article ready"')
    })

    it('should include subtitle', () => {
      const cmd = buildTerminalNotifierCommand({
        title: 'GitToSubstack',
        message: 'Articles generated',
        subtitle: 'Daily update'
      })

      expect(cmd).toContain('-subtitle "Daily update"')
    })

    it('should include open URL for web interface', () => {
      const cmd = buildTerminalNotifierCommand({
        title: 'GitToSubstack',
        message: 'Click to review',
        openUrl: 'http://localhost:3000/questions'
      })

      expect(cmd).toContain('-open "http://localhost:3000/questions"')
    })

    it('should group notifications by identifier', () => {
      const cmd = buildTerminalNotifierCommand({
        title: 'GitToSubstack',
        message: 'New article',
        group: 'git-to-substack-articles'
      })

      expect(cmd).toContain('-group "git-to-substack-articles"')
    })

    it('should always activate Terminal', () => {
      const cmd = buildTerminalNotifierCommand({
        title: 'Test',
        message: 'Test'
      })

      expect(cmd).toContain('-activate com.apple.Terminal')
    })
  })

  describe('Notification Types', () => {
    interface NotificationConfig {
      title: string
      message: string
      subtitle?: string
      sound?: boolean
      openUrl?: string
    }

    const createArticlesReadyNotification = (
      count: number,
      questionsCount: number,
      baseUrl: string
    ): NotificationConfig => ({
      title: 'GitToSubstack',
      message: `${count} article(s) ready for review`,
      subtitle: questionsCount > 0 ? `${questionsCount} questions waiting` : undefined,
      sound: true,
      openUrl: `${baseUrl}/questions`
    })

    const createPublishedNotification = (
      articleTitle: string,
      lang: 'fr' | 'en'
    ): NotificationConfig => ({
      title: 'GitToSubstack',
      message: lang === 'fr' ? 'Article publié' : 'Article published',
      subtitle: articleTitle,
      sound: true
    })

    const createErrorNotification = (
      errorMessage: string
    ): NotificationConfig => ({
      title: 'GitToSubstack - Error',
      message: errorMessage,
      sound: true
    })

    it('should create articles ready notification with questions', () => {
      const notification = createArticlesReadyNotification(2, 3, 'http://localhost:3000')

      expect(notification.title).toBe('GitToSubstack')
      expect(notification.message).toBe('2 article(s) ready for review')
      expect(notification.subtitle).toBe('3 questions waiting')
      expect(notification.sound).toBe(true)
      expect(notification.openUrl).toBe('http://localhost:3000/questions')
    })

    it('should create articles ready notification without questions', () => {
      const notification = createArticlesReadyNotification(1, 0, 'http://localhost:3000')

      expect(notification.message).toBe('1 article(s) ready for review')
      expect(notification.subtitle).toBeUndefined()
    })

    it('should create French published notification', () => {
      const notification = createPublishedNotification('Mon premier article', 'fr')

      expect(notification.message).toBe('Article publié')
      expect(notification.subtitle).toBe('Mon premier article')
    })

    it('should create English published notification', () => {
      const notification = createPublishedNotification('My First Article', 'en')

      expect(notification.message).toBe('Article published')
      expect(notification.subtitle).toBe('My First Article')
    })

    it('should create error notification', () => {
      const notification = createErrorNotification('Failed to connect to Ollama')

      expect(notification.title).toBe('GitToSubstack - Error')
      expect(notification.message).toBe('Failed to connect to Ollama')
    })
  })

  describe('Notification Execution', () => {
    const sendNotification = async (command: string): Promise<{ success: boolean; error?: string }> => {
      return new Promise((resolve) => {
        exec(command, (error, _stdout, stderr) => {
          if (error) {
            resolve({ success: false, error: stderr || error.message })
          } else {
            resolve({ success: true })
          }
        })
      })
    }

    it('should execute notification command successfully', async () => {
      const result = await sendNotification('osascript -e \'display notification "Test"\'')

      expect(exec).toHaveBeenCalled()
      expect(result.success).toBe(true)
    })

    it('should handle execution errors', async () => {
      const mockExec = vi.mocked(exec)
      mockExec.mockImplementationOnce((cmd, callback) => {
        if (typeof callback === 'function') {
          callback(new Error('Command failed'), '', 'osascript: error')
        }
        return { on: vi.fn() } as ReturnType<typeof exec>
      })

      const result = await sendNotification('invalid-command')

      expect(result.success).toBe(false)
      expect(result.error).toBeTruthy()
    })
  })

  describe('Notification Queue', () => {
    interface QueuedNotification {
      id: string
      config: { title: string; message: string }
      scheduledAt: Date
      status: 'pending' | 'sent' | 'failed'
    }

    class NotificationQueue {
      private queue: QueuedNotification[] = []

      add(config: { title: string; message: string }, delay?: number): string {
        const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2)}`
        const scheduledAt = new Date(Date.now() + (delay || 0))

        this.queue.push({
          id,
          config,
          scheduledAt,
          status: 'pending'
        })

        return id
      }

      getPending(): QueuedNotification[] {
        return this.queue.filter(n => n.status === 'pending')
      }

      markSent(id: string): void {
        const notif = this.queue.find(n => n.id === id)
        if (notif) notif.status = 'sent'
      }

      markFailed(id: string): void {
        const notif = this.queue.find(n => n.id === id)
        if (notif) notif.status = 'failed'
      }

      getStats(): { pending: number; sent: number; failed: number } {
        return {
          pending: this.queue.filter(n => n.status === 'pending').length,
          sent: this.queue.filter(n => n.status === 'sent').length,
          failed: this.queue.filter(n => n.status === 'failed').length
        }
      }
    }

    it('should add notifications to queue', () => {
      const queue = new NotificationQueue()

      const id = queue.add({ title: 'Test', message: 'Message' })

      expect(id).toBeTruthy()
      expect(queue.getPending()).toHaveLength(1)
    })

    it('should track notification status', () => {
      const queue = new NotificationQueue()

      const id1 = queue.add({ title: 'Test 1', message: 'Message 1' })
      const id2 = queue.add({ title: 'Test 2', message: 'Message 2' })
      const id3 = queue.add({ title: 'Test 3', message: 'Message 3' })

      queue.markSent(id1)
      queue.markFailed(id2)

      const stats = queue.getStats()

      expect(stats.pending).toBe(1)
      expect(stats.sent).toBe(1)
      expect(stats.failed).toBe(1)
    })

    it('should schedule delayed notifications', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-12-10T10:00:00'))

      const queue = new NotificationQueue()
      queue.add({ title: 'Immediate', message: 'Now' })
      queue.add({ title: 'Delayed', message: 'Later' }, 5000)

      const pending = queue.getPending()
      const immediate = pending.find(n => n.config.title === 'Immediate')
      const delayed = pending.find(n => n.config.title === 'Delayed')

      expect(immediate?.scheduledAt.getTime()).toBeLessThanOrEqual(Date.now())
      expect(delayed?.scheduledAt.getTime()).toBe(Date.now() + 5000)

      vi.useRealTimers()
    })
  })

  describe('macOS Notification Permissions', () => {
    const checkNotificationPermissions = async (): Promise<{
      granted: boolean
      method: 'applescript' | 'terminal-notifier' | 'none'
    }> => {
      // Check if terminal-notifier is available (preferred)
      try {
        const hasTerminalNotifier = await new Promise<boolean>((resolve) => {
          exec('which terminal-notifier', (error) => {
            resolve(!error)
          })
        })

        if (hasTerminalNotifier) {
          return { granted: true, method: 'terminal-notifier' }
        }
      } catch {
        // Fall through to AppleScript
      }

      // AppleScript is always available on macOS
      return { granted: true, method: 'applescript' }
    }

    it('should detect terminal-notifier when available', async () => {
      const mockExec = vi.mocked(exec)
      mockExec.mockImplementationOnce((cmd, callback) => {
        if (typeof callback === 'function') {
          callback(null, '/usr/local/bin/terminal-notifier', '')
        }
        return { on: vi.fn() } as ReturnType<typeof exec>
      })

      const result = await checkNotificationPermissions()

      expect(result.granted).toBe(true)
      expect(result.method).toBe('terminal-notifier')
    })

    it('should fall back to AppleScript when terminal-notifier not found', async () => {
      const mockExec = vi.mocked(exec)
      mockExec.mockImplementationOnce((cmd, callback) => {
        if (typeof callback === 'function') {
          callback(new Error('not found'), '', '')
        }
        return { on: vi.fn() } as ReturnType<typeof exec>
      })

      const result = await checkNotificationPermissions()

      expect(result.granted).toBe(true)
      expect(result.method).toBe('applescript')
    })
  })

  describe('Notification Content Formatting', () => {
    const formatNotificationMessage = (template: string, vars: Record<string, string | number>): string => {
      let result = template
      for (const [key, value] of Object.entries(vars)) {
        result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), String(value))
      }
      return result
    }

    it('should replace template variables', () => {
      const template = '{{count}} article(s) generated for {{project}}'
      const result = formatNotificationMessage(template, { count: 2, project: 'GitToSubstack' })

      expect(result).toBe('2 article(s) generated for GitToSubstack')
    })

    it('should handle multiple occurrences of same variable', () => {
      const template = '{{name}} says: Hello {{name}}!'
      const result = formatNotificationMessage(template, { name: 'Claude' })

      expect(result).toBe('Claude says: Hello Claude!')
    })

    it('should leave unmatched variables as-is', () => {
      const template = '{{known}} and {{unknown}}'
      const result = formatNotificationMessage(template, { known: 'value' })

      expect(result).toBe('value and {{unknown}}')
    })
  })
})
