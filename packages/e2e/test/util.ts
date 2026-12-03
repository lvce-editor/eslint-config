import type { ESLint } from 'eslint'
import { execa } from 'execa'
import { readFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..', '..', '..')

interface FixtureMessage {
  readonly filePath: string
  readonly message: string
}

const parseResult = (fixturePath: string, resultJson: string): readonly FixtureMessage[] => {
  const results = JSON.parse(resultJson) as readonly ESLint.LintResult[]
  const fixtureUri = pathToFileURL(fixturePath).toString()
  const parsed: FixtureMessage[] = []
  for (const file of results) {
    if (file.errorCount === 0) {
      continue
    }
    const relative = pathToFileURL(file.filePath)
      .toString()
      .slice(fixtureUri.length + 1)
    for (const message of file.messages) {
      parsed.push({ filePath: `${relative}:${message.line}`, message: message.message })
    }
  }
  return parsed
}

export const runFixture = async (name: string): Promise<{ readonly expected: unknown; readonly parsed: readonly FixtureMessage[] }> => {
  const fixturePath = join(root, 'packages', 'e2e', 'fixtures', name)
  await execa(`npm`, ['run', 'lint:ci'], {
    cwd: join(fixturePath),
    reject: false,
  })
  const resultFilePath = join(fixturePath, 'result.json')
  const expectedJsonPath = join(fixturePath, 'expected.json')
  const expectedJsonContent = await readFile(expectedJsonPath, 'utf8')
  const expected: unknown = JSON.parse(expectedJsonContent)
  const resultContent = await readFile(resultFilePath, 'utf8')
  const parsed = parseResult(fixturePath, resultContent)
  return { expected, parsed }
}

export const runConfiguredFixture = async (name: string): Promise<readonly FixtureMessage[]> => {
  const fixturePath = join(root, 'packages', 'e2e', 'fixtures', name)
  const eslintPath = join(root, 'node_modules', 'eslint', 'bin', 'eslint.js')
  const { stdout } = await execa('node', [eslintPath, '.', '--format', 'json'], {
    cwd: fixturePath,
    reject: false,
  })
  return parseResult(fixturePath, stdout)
}
