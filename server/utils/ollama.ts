import type { GitAnalysis, ProjectContext, Article, Question, BuildInPublicPlan } from './types'

const config = useRuntimeConfig()

interface OllamaResponse {
  model: string
  response: string
  done: boolean
}

export async function generateWithOllama(prompt: string): Promise<string> {
  const response = await fetch(`${config.ollamaHost}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.ollamaModel,
      prompt,
      stream: false
    })
  })

  if (!response.ok) {
    throw new Error(`Ollama error: ${response.statusText}`)
  }

  const data = await response.json() as OllamaResponse
  return data.response
}

export async function analyzeProjectFromCode(diff: string, existingContext?: ProjectContext): Promise<ProjectContext> {
  const contextPrompt = existingContext
    ? `Existing context:\n${JSON.stringify(existingContext, null, 2)}\n\n`
    : ''

  const prompt = `${contextPrompt}Analyze this code diff and extract/update project information.
Return a JSON object with:
- name: project name
- description: what the project does (user-focused, not technical)
- target: who is this for
- vision: the big picture goal
- features: array of {name, description, status}
- techStack: array of technologies used

Code diff:
${diff}

Return ONLY valid JSON, no explanation.`

  const response = await generateWithOllama(prompt)
  return JSON.parse(response.trim())
}

export async function generateQuestions(
  gitAnalysis: GitAnalysis,
  context: ProjectContext,
  previousArticles: Article[]
): Promise<Question[]> {
  const recentArticles = previousArticles.slice(-5).map(a => a.title).join(', ')

  const prompt = `You are a build-in-public content strategist.

Project context:
${JSON.stringify(context, null, 2)}

Today's code changes:
- ${gitAnalysis.commits.length} commits
- ${gitAnalysis.filesChanged} files changed
- Summary: ${gitAnalysis.summary}

Recent articles: ${recentArticles || 'None yet'}

Generate 3 questions to ask the developer to enrich today's article.
Focus on:
1. The "why" behind the changes (context)
2. How they feel about progress (emotion)
3. How this serves users/vision (target)

Return a JSON array of questions:
[{"id": "q1", "text": "question here", "type": "context|emotion|vision|target", "answered": false}]

Return ONLY valid JSON array.`

  const response = await generateWithOllama(prompt)
  return JSON.parse(response.trim())
}

export async function generateArticle(
  gitAnalysis: GitAnalysis,
  context: ProjectContext,
  answers: Record<string, string>,
  plan: BuildInPublicPlan,
  lang: 'fr' | 'en',
  framework: string
): Promise<{ title: string; content: string }> {
  const langInstruction = lang === 'fr'
    ? 'Write in French. Use a conversational, authentic tone.'
    : 'Write in English. Use a conversational, authentic tone.'

  const prompt = `You are a build-in-public storyteller. Your job is to turn today's work into a compelling article that provides VALUE to readers.

PROJECT CONTEXT:
${JSON.stringify(context, null, 2)}

BUILD IN PUBLIC PLAN (current narrative):
${JSON.stringify(plan, null, 2)}

TODAY'S CODE CHANGES:
- Commits: ${gitAnalysis.commits.map(c => c.message).join(', ')}
- Files: ${gitAnalysis.filesChanged} changed (+${gitAnalysis.insertions}/-${gitAnalysis.deletions})
- Summary: ${gitAnalysis.summary}

DEVELOPER'S ANSWERS TO QUESTIONS:
${Object.entries(answers).map(([q, a]) => `Q: ${q}\nA: ${a}`).join('\n\n')}

FRAMEWORK TO FOLLOW:
${framework}

INSTRUCTIONS:
- ${langInstruction}
- Focus on BENEFITS for users, not technical details
- Tell a story, don't just report
- Choose ONE angle that provides maximum value
- Make readers feel part of the journey
- End with something that makes them want to follow along

Return a JSON object:
{"title": "compelling title", "content": "full article in markdown"}

Return ONLY valid JSON.`

  const response = await generateWithOllama(prompt)
  return JSON.parse(response.trim())
}

export async function updateBuildInPublicPlan(
  currentPlan: BuildInPublicPlan,
  newArticle: Article,
  context: ProjectContext
): Promise<BuildInPublicPlan> {
  const prompt = `You are a build-in-public strategist. Update the editorial plan based on the new article.

Current plan:
${JSON.stringify(currentPlan, null, 2)}

New article published:
- Title: ${newArticle.title}
- Theme: ${newArticle.content.substring(0, 500)}...

Project context:
${JSON.stringify(context, null, 2)}

Update the plan:
- Move phases if needed
- Update narrative arcs
- Suggest new angles based on project evolution

Return the updated plan as JSON (same structure as input).
Return ONLY valid JSON.`

  const response = await generateWithOllama(prompt)
  return JSON.parse(response.trim())
}
