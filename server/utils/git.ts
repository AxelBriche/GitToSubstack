import { simpleGit, type SimpleGit, type LogResult } from 'simple-git'
import type { GitAnalysis, GitCommit } from './types'

export async function analyzeGitHistory(
  projectPath: string,
  since: Date,
  until: Date
): Promise<GitAnalysis> {
  const git: SimpleGit = simpleGit(projectPath)

  // Get commits in the time range
  const log: LogResult = await git.log({
    '--since': since.toISOString(),
    '--until': until.toISOString()
  })

  if (log.all.length === 0) {
    return {
      commits: [],
      summary: 'No commits in this period',
      filesChanged: 0,
      insertions: 0,
      deletions: 0,
      period: {
        from: since.toISOString(),
        to: until.toISOString()
      }
    }
  }

  // Get detailed info for each commit
  const commits: GitCommit[] = await Promise.all(
    log.all.map(async (commit) => {
      const diff = await git.show([commit.hash, '--stat', '--patch'])
      const files = await git.show([commit.hash, '--name-only', '--pretty=format:'])

      return {
        hash: commit.hash,
        message: commit.message,
        author: commit.author_name,
        date: commit.date,
        diff: diff,
        files: files.split('\n').filter(f => f.trim())
      }
    })
  )

  // Calculate stats
  const diffStat = await git.diffSummary([
    `${commits[commits.length - 1].hash}^`,
    commits[0].hash
  ]).catch(() => ({ changed: 0, insertions: 0, deletions: 0 }))

  // Generate summary
  const summary = generateCommitSummary(commits)

  return {
    commits,
    summary,
    filesChanged: diffStat.changed || commits.reduce((acc, c) => acc + c.files.length, 0),
    insertions: diffStat.insertions || 0,
    deletions: diffStat.deletions || 0,
    period: {
      from: since.toISOString(),
      to: until.toISOString()
    }
  }
}

function generateCommitSummary(commits: GitCommit[]): string {
  if (commits.length === 0) return 'No changes'
  if (commits.length === 1) return commits[0].message

  // Group by type of change
  const types: Record<string, string[]> = {
    feat: [],
    fix: [],
    refactor: [],
    docs: [],
    style: [],
    test: [],
    chore: [],
    other: []
  }

  for (const commit of commits) {
    const message = commit.message.toLowerCase()
    let categorized = false

    for (const type of Object.keys(types)) {
      if (message.startsWith(type) || message.includes(`(${type})`)) {
        types[type].push(commit.message)
        categorized = true
        break
      }
    }

    if (!categorized) {
      types.other.push(commit.message)
    }
  }

  // Build summary
  const parts: string[] = []

  if (types.feat.length > 0) {
    parts.push(`${types.feat.length} new feature(s)`)
  }
  if (types.fix.length > 0) {
    parts.push(`${types.fix.length} bug fix(es)`)
  }
  if (types.refactor.length > 0) {
    parts.push(`${types.refactor.length} refactoring(s)`)
  }
  if (types.other.length > 0 && parts.length === 0) {
    parts.push(`${commits.length} changes`)
  }

  return parts.join(', ') || `${commits.length} commits`
}

export async function commitAndPush(
  projectPath: string,
  message: string
): Promise<string> {
  const git: SimpleGit = simpleGit(projectPath)

  await git.add('.')
  const result = await git.commit(message)

  return result.commit
}

export async function getRepoInfo(projectPath: string): Promise<{
  name: string
  branch: string
  remote?: string
}> {
  const git: SimpleGit = simpleGit(projectPath)

  const branch = await git.branchLocal()
  const remotes = await git.getRemotes(true)

  let name = projectPath.split('/').pop() || 'unknown'

  if (remotes.length > 0 && remotes[0].refs.fetch) {
    const match = remotes[0].refs.fetch.match(/\/([^/]+?)(?:\.git)?$/)
    if (match) name = match[1]
  }

  return {
    name,
    branch: branch.current,
    remote: remotes[0]?.refs.fetch
  }
}
