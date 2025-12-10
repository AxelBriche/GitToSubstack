import { Resend } from 'resend'

const config = useRuntimeConfig()

let resendClient: Resend | null = null

function getResendClient(): Resend {
  if (!resendClient) {
    if (!config.resendApiKey) {
      throw new Error('RESEND_API_KEY is not configured')
    }
    resendClient = new Resend(config.resendApiKey)
  }
  return resendClient
}

export interface EmailOptions {
  to: string
  subject: string
  html: string
  scheduledAt?: Date
}

export async function sendEmail(options: EmailOptions): Promise<{ id: string }> {
  const resend = getResendClient()

  const payload: Parameters<typeof resend.emails.send>[0] = {
    from: 'GitToSubstack <onboarding@resend.dev>',
    to: options.to,
    subject: options.subject,
    html: options.html
  }

  // Resend supports scheduling
  if (options.scheduledAt) {
    payload.scheduledAt = options.scheduledAt.toISOString()
  }

  const result = await resend.emails.send(payload)

  if (result.error) {
    throw new Error(`Resend error: ${result.error.message}`)
  }

  return { id: result.data?.id || 'unknown' }
}

export async function publishToSubstack(
  article: { title: string; content: string },
  scheduledAt?: Date
): Promise<{ id: string; scheduledAt?: string }> {
  if (!config.substackEmail) {
    throw new Error('SUBSTACK_EMAIL is not configured')
  }

  // Convert markdown to HTML for email
  const html = markdownToHtml(article.content)

  const result = await sendEmail({
    to: config.substackEmail,
    subject: article.title,
    html,
    scheduledAt
  })

  return {
    id: result.id,
    scheduledAt: scheduledAt?.toISOString()
  }
}

function markdownToHtml(markdown: string): string {
  // Basic markdown to HTML conversion
  // In production, use a proper library like marked or remark
  let html = markdown
    // Headers
    .replace(/^### (.*$)/gm, '<h3>$1</h3>')
    .replace(/^## (.*$)/gm, '<h2>$1</h2>')
    .replace(/^# (.*$)/gm, '<h1>$1</h1>')
    // Bold and italic
    .replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    // Links
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    // Code blocks
    .replace(/```[\w]*\n([\s\S]*?)```/g, '<pre><code>$1</code></pre>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // Lists
    .replace(/^\s*-\s+(.*$)/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>')
    // Paragraphs
    .replace(/\n\n/g, '</p><p>')
    // Blockquotes
    .replace(/^>\s+(.*$)/gm, '<blockquote>$1</blockquote>')
    // Horizontal rules
    .replace(/^---$/gm, '<hr>')

  return `<div style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; line-height: 1.6;">
    <p>${html}</p>
  </div>`
}

export function getOptimalPublishTime(lang: 'fr' | 'en'): Date {
  const now = new Date()
  const dayOfWeek = now.getDay()
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6

  // Target times
  const targetHour = isWeekend ? 9 : 10

  // Create scheduled date
  const scheduled = new Date(now)
  scheduled.setHours(targetHour, 0, 0, 0)

  // If target time already passed today, schedule for tomorrow
  if (scheduled <= now) {
    scheduled.setDate(scheduled.getDate() + 1)
  }

  // For French audience, use Paris time (UTC+1/+2)
  // For English audience, use EST (UTC-5/-4)
  if (lang === 'en') {
    // Adjust for EST audience
    scheduled.setHours(scheduled.getHours() + 5)
  }

  return scheduled
}
