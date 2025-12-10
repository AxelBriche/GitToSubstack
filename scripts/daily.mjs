#!/usr/bin/env node

/**
 * GitToSubstack Daily Generation Script
 *
 * This script is designed to be run by launchd at 4am daily.
 * It triggers the article generation process and sends notifications.
 */

import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

const API_URL = process.env.API_URL || 'http://localhost:3000'

async function sendNotification(title, message) {
  const script = `display notification "${message}" with title "${title}" sound name "default"`
  try {
    await execAsync(`osascript -e '${script}'`)
  } catch (error) {
    console.error('Failed to send notification:', error.message)
  }
}

async function main() {
  console.log(`[${new Date().toISOString()}] Starting daily generation...`)

  try {
    // Call the generate API
    const response = await fetch(`${API_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    })

    if (!response.ok) {
      throw new Error(`API returned ${response.status}: ${response.statusText}`)
    }

    const result = await response.json()

    if (result.success) {
      console.log(`Generated ${result.drafts} drafts from ${result.commits} commits`)
      console.log(`${result.questions} questions waiting for answers`)

      await sendNotification(
        'GitToSubstack',
        `${result.drafts} article(s) ready! ${result.questions} questions waiting.`
      )
    } else {
      console.log('No new content:', result.message)
    }

  } catch (error) {
    console.error('Generation failed:', error.message)

    await sendNotification(
      'GitToSubstack Error',
      `Daily generation failed: ${error.message}`
    )

    process.exit(1)
  }

  console.log(`[${new Date().toISOString()}] Daily generation complete`)
}

main()
