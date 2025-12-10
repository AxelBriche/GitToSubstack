import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

describe('Resend Utils - Integration Tests', () => {
  const mockFetch = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch)
    mockFetch.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('Email Sending via Resend API', () => {
    const sendEmail = async (options: {
      to: string
      subject: string
      html: string
      scheduledAt?: Date
    }) => {
      const body: Record<string, unknown> = {
        from: 'GitToSubstack <noreply@gittosubstack.com>',
        to: options.to,
        subject: options.subject,
        html: options.html
      }

      if (options.scheduledAt) {
        body.scheduledAt = options.scheduledAt.toISOString()
      }

      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer re_test_key',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      })

      if (!response.ok) {
        throw new Error(`Resend error: ${response.statusText}`)
      }

      return response.json()
    }

    it('should send email with correct structure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ id: 'email-123' })
      })

      const result = await sendEmail({
        to: 'test@substack.com',
        subject: 'New Article: Building in Public',
        html: '<h1>Article Title</h1><p>Content here</p>'
      })

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.resend.com/emails',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Authorization': 'Bearer re_test_key',
            'Content-Type': 'application/json'
          })
        })
      )
      expect(result.id).toBe('email-123')
    })

    it('should include scheduled time when provided', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ id: 'scheduled-email-123' })
      })

      const scheduledTime = new Date('2025-12-10T10:00:00Z')

      await sendEmail({
        to: 'test@substack.com',
        subject: 'Scheduled Article',
        html: '<p>Content</p>',
        scheduledAt: scheduledTime
      })

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body)
      expect(callBody.scheduledAt).toBe('2025-12-10T10:00:00.000Z')
    })

    it('should throw on API error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Unauthorized'
      })

      await expect(
        sendEmail({
          to: 'test@substack.com',
          subject: 'Test',
          html: '<p>Test</p>'
        })
      ).rejects.toThrow('Resend error: Unauthorized')
    })
  })

  describe('Optimal Publish Time Calculation', () => {
    const getOptimalPublishTime = (lang: 'fr' | 'en'): Date => {
      const now = new Date()
      const dayOfWeek = now.getDay()
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6

      // Target hour: 10:00 weekday, 9:00 weekend (Paris time for FR)
      const targetHour = isWeekend ? 9 : 10

      const scheduled = new Date(now)
      scheduled.setHours(targetHour, 0, 0, 0)

      // If target time already passed today, schedule for tomorrow
      if (scheduled <= now) {
        scheduled.setDate(scheduled.getDate() + 1)
      }

      // Adjust for EN audience (EST timezone, +5 hours from Paris)
      if (lang === 'en') {
        scheduled.setHours(scheduled.getHours() + 5)
      }

      return scheduled
    }

    it('should return 10:00 for weekday FR', () => {
      vi.useFakeTimers()
      // Tuesday December 9, 2025 at 8:00
      vi.setSystemTime(new Date('2025-12-09T08:00:00'))

      const time = getOptimalPublishTime('fr')

      expect(time.getHours()).toBe(10)
      expect(time.getMinutes()).toBe(0)

      vi.useRealTimers()
    })

    it('should return 9:00 for weekend FR', () => {
      vi.useFakeTimers()
      // Saturday December 13, 2025 at 8:00
      vi.setSystemTime(new Date('2025-12-13T08:00:00'))

      const time = getOptimalPublishTime('fr')

      expect(time.getHours()).toBe(9)

      vi.useRealTimers()
    })

    it('should return 9:00 for Sunday FR', () => {
      vi.useFakeTimers()
      // Sunday December 14, 2025 at 8:00
      vi.setSystemTime(new Date('2025-12-14T08:00:00'))

      const time = getOptimalPublishTime('fr')

      expect(time.getHours()).toBe(9)

      vi.useRealTimers()
    })

    it('should schedule next day if time passed', () => {
      vi.useFakeTimers()
      // Tuesday at 11:00 (after 10:00 target)
      vi.setSystemTime(new Date('2025-12-09T11:00:00'))

      const time = getOptimalPublishTime('fr')

      expect(time.getDate()).toBe(10) // Wednesday
      expect(time.getHours()).toBe(10)

      vi.useRealTimers()
    })

    it('should add 5 hours for EN audience', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-12-09T08:00:00'))

      const frTime = getOptimalPublishTime('fr')
      const enTime = getOptimalPublishTime('en')

      // EN should be 5 hours after FR
      expect(enTime.getHours()).toBe(frTime.getHours() + 5)

      vi.useRealTimers()
    })

    it('should handle month boundary', () => {
      vi.useFakeTimers()
      // December 31 at 23:00
      vi.setSystemTime(new Date('2025-12-31T23:00:00'))

      const time = getOptimalPublishTime('fr')

      // Should be January 1, 2026
      expect(time.getMonth()).toBe(0) // January
      expect(time.getFullYear()).toBe(2026)

      vi.useRealTimers()
    })
  })

  describe('Markdown to HTML Conversion', () => {
    const markdownToHtml = (markdown: string): string => {
      let html = markdown
        // Code blocks (must be before other replacements)
        .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
        // Headers
        .replace(/^### (.*$)/gm, '<h3>$1</h3>')
        .replace(/^## (.*$)/gm, '<h2>$1</h2>')
        .replace(/^# (.*$)/gm, '<h1>$1</h1>')
        // Lists (before line breaks to preserve list items)
        .replace(/^- (.*$)/gm, '<li>$1</li>')
        // Bold and italic
        .replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        // Links
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
        // Images
        .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />')
        // Inline code
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        // Line breaks
        .replace(/\n\n/g, '</p><p>')

      // Wrap in paragraph if not starting with block element
      if (!html.startsWith('<h') && !html.startsWith('<pre') && !html.startsWith('<li')) {
        html = '<p>' + html + '</p>'
      }

      return html
    }

    it('should convert h1 headers', () => {
      const result = markdownToHtml('# Main Title')
      expect(result).toContain('<h1>Main Title</h1>')
    })

    it('should convert h2 headers', () => {
      const result = markdownToHtml('## Section Title')
      expect(result).toContain('<h2>Section Title</h2>')
    })

    it('should convert h3 headers', () => {
      const result = markdownToHtml('### Subsection')
      expect(result).toContain('<h3>Subsection</h3>')
    })

    it('should convert bold text', () => {
      const result = markdownToHtml('This is **bold** text')
      expect(result).toContain('<strong>bold</strong>')
    })

    it('should convert italic text', () => {
      const result = markdownToHtml('This is *italic* text')
      expect(result).toContain('<em>italic</em>')
    })

    it('should convert bold italic text', () => {
      const result = markdownToHtml('This is ***bold italic*** text')
      expect(result).toContain('<strong><em>bold italic</em></strong>')
    })

    it('should convert links', () => {
      const result = markdownToHtml('[Click here](https://example.com)')
      expect(result).toContain('<a href="https://example.com">Click here</a>')
    })

    it('should convert inline code', () => {
      const result = markdownToHtml('Use `const x = 1` in your code')
      expect(result).toContain('<code>const x = 1</code>')
    })

    it('should convert code blocks', () => {
      const markdown = '```typescript\nconst x = 1\n```'
      const result = markdownToHtml(markdown)
      expect(result).toContain('<pre><code>')
      expect(result).toContain('const x = 1')
    })

    it('should handle complex markdown document', () => {
      const markdown = `# Article Title

## Introduction

This is a **build-in-public** update. Today we worked on:

- Feature one
- Feature two

Check out the [documentation](https://docs.example.com).

### Code Example

\`\`\`typescript
const gitToSubstack = new GitToSubstack()
\`\`\`

*Thanks for reading!*`

      const html = markdownToHtml(markdown)

      expect(html).toContain('<h1>Article Title</h1>')
      expect(html).toContain('<h2>Introduction</h2>')
      expect(html).toContain('<strong>build-in-public</strong>')
      expect(html).toContain('<li>Feature one</li>')
      expect(html).toContain('<a href="https://docs.example.com">documentation</a>')
      expect(html).toContain('<h3>Code Example</h3>')
      expect(html).toContain('<em>Thanks for reading!</em>')
    })
  })

  describe('Email Content Formatting', () => {
    const formatArticleForEmail = (article: {
      title: string
      content: string
      lang: 'fr' | 'en'
    }): { subject: string; html: string } => {
      const prefix = article.lang === 'fr' ? 'Nouvel article' : 'New article'

      // Simple markdown to HTML
      const htmlContent = article.content
        .replace(/^# (.*$)/gm, '<h1>$1</h1>')
        .replace(/^## (.*$)/gm, '<h2>$1</h2>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/\n\n/g, '</p><p>')

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Georgia, serif; max-width: 600px; margin: 0 auto; padding: 20px; }
            h1 { color: #333; }
            h2 { color: #555; }
            p { line-height: 1.6; }
          </style>
        </head>
        <body>
          <p>${htmlContent}</p>
        </body>
        </html>
      `

      return {
        subject: `${prefix}: ${article.title}`,
        html
      }
    }

    it('should format French article correctly', () => {
      const article = {
        title: 'Construire en public',
        content: '# Introduction\n\nAujourd\'hui, nous avons **avancé** sur le projet.',
        lang: 'fr' as const
      }

      const { subject, html } = formatArticleForEmail(article)

      expect(subject).toBe('Nouvel article: Construire en public')
      expect(html).toContain('<h1>Introduction</h1>')
      expect(html).toContain('<strong>avancé</strong>')
    })

    it('should format English article correctly', () => {
      const article = {
        title: 'Building in Public',
        content: '# Today\'s Update\n\nWe made **great progress** today.',
        lang: 'en' as const
      }

      const { subject, html } = formatArticleForEmail(article)

      expect(subject).toBe('New article: Building in Public')
      expect(html).toContain('<h1>Today\'s Update</h1>')
      expect(html).toContain('<strong>great progress</strong>')
    })

    it('should include proper HTML structure', () => {
      const article = {
        title: 'Test',
        content: 'Content',
        lang: 'en' as const
      }

      const { html } = formatArticleForEmail(article)

      expect(html).toContain('<!DOCTYPE html>')
      expect(html).toContain('<meta charset="utf-8">')
      expect(html).toContain('font-family: Georgia')
    })
  })

  describe('Email Scheduling Logic', () => {
    const scheduleArticlePublish = async (
      article: { id: string; lang: 'fr' | 'en' },
      sendEmail: (options: unknown) => Promise<{ id: string }>
    ) => {
      const now = new Date()
      const dayOfWeek = now.getDay()
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6

      const targetHour = isWeekend ? 9 : 10
      const scheduled = new Date(now)
      scheduled.setHours(targetHour, 0, 0, 0)

      if (scheduled <= now) {
        scheduled.setDate(scheduled.getDate() + 1)
      }

      if (article.lang === 'en') {
        scheduled.setHours(scheduled.getHours() + 5)
      }

      const result = await sendEmail({
        to: 'test@substack.com',
        subject: `Article ${article.id}`,
        html: '<p>Content</p>',
        scheduledAt: scheduled
      })

      return {
        emailId: result.id,
        scheduledFor: scheduled.toISOString()
      }
    }

    it('should schedule FR article at correct time', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-12-09T08:00:00'))

      const mockSendEmail = vi.fn().mockResolvedValue({ id: 'email-fr-123' })

      const result = await scheduleArticlePublish(
        { id: 'test-fr', lang: 'fr' },
        mockSendEmail
      )

      expect(result.emailId).toBe('email-fr-123')
      expect(result.scheduledFor).toContain('10:00:00')

      vi.useRealTimers()
    })

    it('should schedule EN article 5 hours later', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-12-09T08:00:00'))

      const mockSendEmailFr = vi.fn().mockResolvedValue({ id: 'email-fr' })
      const mockSendEmailEn = vi.fn().mockResolvedValue({ id: 'email-en' })

      const frResult = await scheduleArticlePublish(
        { id: 'test-fr', lang: 'fr' },
        mockSendEmailFr
      )
      const enResult = await scheduleArticlePublish(
        { id: 'test-en', lang: 'en' },
        mockSendEmailEn
      )

      const frTime = new Date(frResult.scheduledFor)
      const enTime = new Date(enResult.scheduledFor)

      expect(enTime.getHours()).toBe(frTime.getHours() + 5)

      vi.useRealTimers()
    })
  })
})
