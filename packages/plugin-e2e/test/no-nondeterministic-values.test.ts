import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-nondeterministic-values.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

const error = (call: string): { data: { call: string }; messageId: string } => ({ data: { call }, messageId: 'noNondeterministicValues' })

ruleTester.run('no-nondeterministic-values', rule, {
  invalid: [
    {
      code: `
export const test = async ({ FileSystem }) => {
  const tmpDir = await FileSystem.getTmpDir()
  const uri = \`\${tmpDir}/target-\${Date.now()}.txt\`
}
`,
      errors: [error('Date.now()')],
    },
    {
      code: `const id = Math.random()`,
      errors: [error('Math.random()')],
    },
    {
      code: `const id = crypto.randomUUID()`,
      errors: [error('crypto.randomUUID()')],
    },
    {
      code: `const id = globalThis.crypto.randomUUID()`,
      errors: [error('crypto.randomUUID()')],
    },
    {
      code: `crypto.getRandomValues(new Uint8Array(4))`,
      errors: [error('crypto.getRandomValues()')],
    },
    {
      code: `const value = performance.now()`,
      errors: [error('performance.now()')],
    },
    {
      code: `const pullRequest = { updatedAt: new Date().toISOString() }`,
      errors: [error('new Date()')],
    },
    {
      code: `const pullRequest = { updatedAt: new Date }`,
      errors: [error('new Date()')],
    },
    {
      code: `const text = Date()`,
      errors: [error('Date()')],
    },
    {
      code: `const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()`,
      errors: [error('Date.now()')],
    },
    {
      code: `const updatedAt = Math.floor(Date.now() / 1000) - daysAgo * daySeconds`,
      errors: [error('Date.now()')],
    },
    {
      // start is also used as input, so it is not only a timing value
      code: `
const start = Date.now()
const marker = \`marker-\${start}\`
`,
      errors: [error('Date.now()')],
    },
    {
      // offset is not a clock reading
      code: `
const offset = 5
const value = Date.now() - offset
`,
      errors: [error('Date.now()')],
    },
  ],
  valid: [
    {
      code: `const date = new Date(2024, 0, 1)`,
    },
    {
      code: `const date = new Date('2024-01-01T00:00:00.000Z').toISOString()`,
    },
    {
      code: `
const start = performance.now()
await doWork()
const duration = performance.now() - start
`,
    },
    {
      code: `
const start = Date.now()
await doWork()
if (Date.now() - start >= 10_000) throw new Error('stalled')
`,
    },
    {
      code: `
const deadline = Date.now() + 5000
while (Date.now() < deadline) {
  await check()
}
`,
    },
    {
      code: `
let deadline
do {
  deadline ??= Date.now() + 5000
  await check()
} while (Date.now() < deadline)
`,
    },
    {
      code: `
const Date = { now: () => 1 }
const id = Date.now()
const date = new Date()
`,
    },
    {
      code: `
const Math = { random: () => 0.5 }
const id = Math.random()
`,
    },
    {
      code: `const uri = \`\${tmpDir}/file.txt\``,
    },
  ],
})
