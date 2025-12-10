import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdir, writeFile, rm } from 'fs/promises'
import { join } from 'path'
import { simpleGit } from 'simple-git'
import { analyzeGitHistory, getRepoInfo } from '../../server/utils/git'

const TEST_REPO_DIR = '/tmp/git-to-substack-test-repo'

describe('Git Utils - Real Integration Tests', () => {
  beforeEach(async () => {
    // Create a real git repository for testing
    await rm(TEST_REPO_DIR, { recursive: true, force: true })
    await mkdir(TEST_REPO_DIR, { recursive: true })

    const git = simpleGit(TEST_REPO_DIR)
    await git.init()
    await git.addConfig('user.email', 'test@example.com')
    await git.addConfig('user.name', 'Test User')
    // Disable GPG signing for tests (environment may have signing configured)
    await git.addConfig('commit.gpgsign', 'false')
  })

  afterEach(async () => {
    await rm(TEST_REPO_DIR, { recursive: true, force: true })
  })

  describe('analyzeGitHistory', () => {
    it('should handle repo with no commits in time range', async () => {
      // Create an initial commit so the repo is valid
      const git = simpleGit(TEST_REPO_DIR)
      await writeFile(join(TEST_REPO_DIR, 'init.txt'), 'init')
      await git.add('.')
      await git.commit('Initial commit')

      // Query a time range that excludes all commits
      const futureStart = new Date(Date.now() + 60 * 60 * 1000)
      const futureEnd = new Date(Date.now() + 2 * 60 * 60 * 1000)

      const analysis = await analyzeGitHistory(TEST_REPO_DIR, futureStart, futureEnd)

      expect(analysis.commits).toHaveLength(0)
      expect(analysis.summary).toBe('No commits in this period')
      expect(analysis.filesChanged).toBe(0)
      expect(analysis.insertions).toBe(0)
      expect(analysis.deletions).toBe(0)
    })

    it('should analyze commits within time range', async () => {
      const git = simpleGit(TEST_REPO_DIR)

      // Create a file and commit
      await writeFile(join(TEST_REPO_DIR, 'feature.ts'), 'export const hello = () => "world"')
      await git.add('.')
      await git.commit('feat: Add hello function')

      // Create another file and commit
      await writeFile(join(TEST_REPO_DIR, 'utils.ts'), 'export const add = (a: number, b: number) => a + b')
      await git.add('.')
      await git.commit('feat: Add math utilities')

      const now = new Date()
      const since = new Date(now.getTime() - 60 * 60 * 1000) // 1 hour ago

      const analysis = await analyzeGitHistory(TEST_REPO_DIR, since, now)

      expect(analysis.commits.length).toBeGreaterThanOrEqual(2)
      expect(analysis.summary).toContain('2 new feature')
      expect(analysis.filesChanged).toBeGreaterThan(0)
    })

    it('should correctly categorize different commit types', async () => {
      const git = simpleGit(TEST_REPO_DIR)

      // Feature commit
      await writeFile(join(TEST_REPO_DIR, 'feature1.ts'), 'export const f1 = 1')
      await git.add('.')
      await git.commit('feat: Add feature 1')

      // Fix commit
      await writeFile(join(TEST_REPO_DIR, 'fix1.ts'), 'export const fix = true')
      await git.add('.')
      await git.commit('fix: Fix bug in feature')

      // Refactor commit
      await writeFile(join(TEST_REPO_DIR, 'refactor.ts'), 'export const r = "refactored"')
      await git.add('.')
      await git.commit('refactor: Clean up code')

      const now = new Date()
      const since = new Date(now.getTime() - 60 * 60 * 1000)

      const analysis = await analyzeGitHistory(TEST_REPO_DIR, since, now)

      expect(analysis.commits.length).toBe(3)
      // Check that summary reflects different commit types
      expect(analysis.summary).toMatch(/feature|fix|refactor/i)
    })

    it('should include file changes and diffs for each commit', async () => {
      const git = simpleGit(TEST_REPO_DIR)

      const fileContent = `export function complexFunction() {
  const data = [1, 2, 3, 4, 5]
  return data.map(x => x * 2)
}`

      await writeFile(join(TEST_REPO_DIR, 'complex.ts'), fileContent)
      await git.add('.')
      await git.commit('feat: Add complex function')

      const now = new Date()
      const since = new Date(now.getTime() - 60 * 60 * 1000)

      const analysis = await analyzeGitHistory(TEST_REPO_DIR, since, now)

      expect(analysis.commits[0]).toBeDefined()
      expect(analysis.commits[0]?.files).toContain('complex.ts')
      expect(analysis.commits[0]?.diff).toContain('complexFunction')
    })

    it('should filter commits by time range correctly', async () => {
      const git = simpleGit(TEST_REPO_DIR)

      // Create commit
      await writeFile(join(TEST_REPO_DIR, 'recent.ts'), 'export const recent = true')
      await git.add('.')
      await git.commit('feat: Recent commit')

      // Query with future time range (should find nothing)
      const futureStart = new Date(Date.now() + 60 * 60 * 1000) // 1 hour from now
      const futureEnd = new Date(Date.now() + 2 * 60 * 60 * 1000) // 2 hours from now

      const analysis = await analyzeGitHistory(TEST_REPO_DIR, futureStart, futureEnd)

      expect(analysis.commits).toHaveLength(0)
      expect(analysis.summary).toBe('No commits in this period')
    })

    it('should calculate insertions and deletions', async () => {
      const git = simpleGit(TEST_REPO_DIR)

      // Create initial file
      await writeFile(join(TEST_REPO_DIR, 'stats.ts'), 'line1\nline2\nline3\nline4\nline5')
      await git.add('.')
      await git.commit('feat: Initial file')

      // Modify file (delete some lines, add others)
      await writeFile(join(TEST_REPO_DIR, 'stats.ts'), 'line1\nmodified\nnewline1\nnewline2')
      await git.add('.')
      await git.commit('refactor: Modify file')

      const now = new Date()
      const since = new Date(now.getTime() - 60 * 60 * 1000)

      const analysis = await analyzeGitHistory(TEST_REPO_DIR, since, now)

      expect(analysis.commits.length).toBe(2)
      // Stats should reflect changes
      expect(typeof analysis.insertions).toBe('number')
      expect(typeof analysis.deletions).toBe('number')
    })
  })

  describe('getRepoInfo', () => {
    it('should return repo name from directory', async () => {
      // Need at least one commit for branch to exist
      const git = simpleGit(TEST_REPO_DIR)
      await writeFile(join(TEST_REPO_DIR, 'init.txt'), 'init')
      await git.add('.')
      await git.commit('Initial commit')

      const info = await getRepoInfo(TEST_REPO_DIR)

      expect(info.name).toBe('git-to-substack-test-repo')
      // Branch could be 'master' or 'main' depending on git config
      expect(['master', 'main']).toContain(info.branch)
    })

    it('should return current branch name', async () => {
      const git = simpleGit(TEST_REPO_DIR)

      // Need at least one commit to create branches
      await writeFile(join(TEST_REPO_DIR, 'init.txt'), 'initial')
      await git.add('.')
      await git.commit('Initial commit')

      // Create and checkout a new branch
      await git.checkoutLocalBranch('feature-branch')

      const info = await getRepoInfo(TEST_REPO_DIR)

      expect(info.branch).toBe('feature-branch')
    })

    it('should detect remote URL when present', async () => {
      const git = simpleGit(TEST_REPO_DIR)

      // Add a remote
      await git.addRemote('origin', 'https://github.com/test/my-project.git')

      const info = await getRepoInfo(TEST_REPO_DIR)

      expect(info.remote).toBe('https://github.com/test/my-project.git')
      expect(info.name).toBe('my-project')
    })

    it('should handle repo without remote', async () => {
      const info = await getRepoInfo(TEST_REPO_DIR)

      expect(info.remote).toBeUndefined()
      expect(info.name).toBeTruthy()
    })
  })

  describe('Edge Cases', () => {
    it('should handle commits with special characters in message', async () => {
      const git = simpleGit(TEST_REPO_DIR)

      await writeFile(join(TEST_REPO_DIR, 'special.ts'), 'export const s = 1')
      await git.add('.')
      await git.commit('feat: Add "quotes" & special <chars>')

      const now = new Date()
      const since = new Date(now.getTime() - 60 * 60 * 1000)

      const analysis = await analyzeGitHistory(TEST_REPO_DIR, since, now)

      expect(analysis.commits[0]?.message).toContain('quotes')
    })

    it('should handle binary files gracefully', async () => {
      const git = simpleGit(TEST_REPO_DIR)

      // Create a "binary-like" file
      const binaryContent = Buffer.from([0x00, 0x01, 0x02, 0xff, 0xfe])
      await writeFile(join(TEST_REPO_DIR, 'binary.bin'), binaryContent)
      await git.add('.')
      await git.commit('feat: Add binary file')

      const now = new Date()
      const since = new Date(now.getTime() - 60 * 60 * 1000)

      // Should not throw
      const analysis = await analyzeGitHistory(TEST_REPO_DIR, since, now)

      expect(analysis.commits).toHaveLength(1)
      expect(analysis.commits[0]?.files).toContain('binary.bin')
    })

    it('should handle large number of files changed', async () => {
      const git = simpleGit(TEST_REPO_DIR)

      // Create multiple files
      for (let i = 0; i < 20; i++) {
        await writeFile(join(TEST_REPO_DIR, `file${i}.ts`), `export const v${i} = ${i}`)
      }
      await git.add('.')
      await git.commit('feat: Add many files')

      const now = new Date()
      const since = new Date(now.getTime() - 60 * 60 * 1000)

      const analysis = await analyzeGitHistory(TEST_REPO_DIR, since, now)

      expect(analysis.commits[0]?.files.length).toBe(20)
      expect(analysis.filesChanged).toBeGreaterThanOrEqual(20)
    })

    it('should handle nested directory structure', async () => {
      const git = simpleGit(TEST_REPO_DIR)

      await mkdir(join(TEST_REPO_DIR, 'src', 'components'), { recursive: true })
      await writeFile(join(TEST_REPO_DIR, 'src', 'components', 'Button.tsx'), 'export const Button = () => <button/>')
      await git.add('.')
      await git.commit('feat: Add Button component')

      const now = new Date()
      const since = new Date(now.getTime() - 60 * 60 * 1000)

      const analysis = await analyzeGitHistory(TEST_REPO_DIR, since, now)

      expect(analysis.commits[0]?.files).toContain('src/components/Button.tsx')
    })
  })
})
