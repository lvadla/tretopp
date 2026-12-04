import { NodeServices } from '@effect/platform-node'
import { Effect, Redacted } from 'effect'
import { McpClient, McpProtocol } from 'effect/ai'
import { ChildProcess } from 'effect/process'
import { lstatSync, readdirSync } from 'node:fs'
import { relative } from 'node:path'
import { CheckReport } from 'traits/CheckReport'

function git(...args: string[]) {
  const result = Bun.spawnSync(['git', '--literal-pathspecs', ...args], { stderr: 'inherit' })
  if (!result.success) throw new Error(`git ${args[0]} failed.`)
  return result.stdout.toString()
}

function eligible(file: string) {
  if (
    /^(?:secrets|data|node_modules|\.agents|\.pi)\//.test(file) ||
    /(^|\/)\.env(?:\.|$)/.test(file)
  )
    return false
  return (
    /\.(?:[cm]?[jt]sx?|css|html|md)$/.test(file) || ['package.json', 'tsconfig.json'].includes(file)
  )
}

function requireStagedContent(files: string[]) {
  if (files.some((file) => !lstatSync(file).isFile())) {
    throw new Error('A staged review path is not a regular file.')
  }
  if (git('diff', '--name-only', '-z', '--', ...files, 'traits.ts', '.agents/traits')) {
    throw new Error(
      'Files to review or trait definitions have unstaged changes. Stage or stash them before committing.',
    )
  }
}

async function checkTraits(files: string[]) {
  const apiKey =
    Bun.env.OPENROUTER_API_KEY ||
    Bun.spawnSync(
      ['timeout', '5', 'secret-tool', 'lookup', 'app', 'tretopp', 'service', 'openrouter'],
      { stderr: 'ignore' },
    )
      .stdout.toString()
      .trim()
  if (!apiKey)
    throw new Error('OpenRouter key unavailable. Unlock the keyring or set OPENROUTER_API_KEY.')

  const client = McpClient.layerStdio({
    name: 'tretopp-commit-hook',
    version: '1',
    protocol: McpProtocol.v2025_11_25,
    command: ChildProcess.make('bun', ['x', '--no-install', 'traits', 'mcp'], {
      extendEnv: true,
      env: { OPENROUTER_API_KEY: Redacted.make(apiKey) },
      stderr: 'ignore',
    }),
  })

  return Effect.runPromise(
    Effect.gen(function* () {
      const mcp = yield* McpClient.McpClient
      const tool = (yield* mcp.listTools()).find((tool) => tool.name === 'check_traits')
      if (!tool) return yield* Effect.fail(new Error('Traits MCP does not expose check_traits.'))
      return yield* mcp.callTool({
        tool,
        schema: CheckReport,
        arguments: {
          include: files.map((file) => file.replace(/[\[\]*?{}]/g, '\\$&')),
          circumstances: 'Git commit check of staged project files.',
        },
      })
    }).pipe(
      Effect.provide(client),
      Effect.provide(NodeServices.layer),
      Effect.timeout('2 minutes'),
    ),
  ).catch(() => {
    throw new Error(
      'Traits could not complete the check. Verify the trait definitions and OpenRouter configuration.',
    )
  })
}

async function main() {
  const index = git('write-tree')
  const files = git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
    .split('\0')
    .filter(eligible)
  if (!files.length) return console.log('Traits: no staged source or documentation to check.')
  requireStagedContent(files)
  if (!readdirSync('.agents/traits').some((name) => name.endsWith('.md'))) {
    return console.log('Traits: no saved rules to check yet.')
  }

  const report = await checkTraits(files)
  requireStagedContent(files)
  if (git('write-tree') !== index)
    throw new Error('The index changed during the check. Retry the commit.')
  let hasViolation = false
  for (const file of report.files) {
    const path = relative(process.cwd(), file.path)
    for (const { startLine, findings } of file.chunks) {
      for (const { traitName, assessment } of findings) {
        if (assessment.classification === 'violation') hasViolation = true
        console.error(
          `Traits: ${path} (chunk starts at line ${startLine}): ${traitName} — ${assessment.classification}`,
        )
      }
    }
  }
  if (hasViolation) throw new Error('Review the violations above against the named traits.')
  console.log(report.files.length ? 'Traits: passed with warnings.' : 'Traits: passed.')
}

try {
  await main()
} catch (error) {
  console.error(
    `Commit blocked: ${error instanceof Error ? error.message : 'Traits check failed.'}`,
  )
  process.exitCode = 1
}
