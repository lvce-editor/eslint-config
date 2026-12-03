import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-real-timers.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

ruleTester.run('no-real-timers', rule, {
  invalid: [
    {
      code: `
test('loads', async () => {
  await new Promise((resolve) => setTimeout(resolve, 100))
  expect(state.loaded).toBe(true)
})
`,
      errors: [{ data: { name: 'setTimeout' }, messageId: 'noRealTimers' }],
    },
    {
      code: `
test('resolves later', async () => {
  const promise = run()
  setTimeout(() => resolveTask(), 10)
  await promise
})
`,
      errors: [{ messageId: 'noRealTimers' }],
    },
    {
      code: `
test('polls', () => {
  const id = globalThis.setInterval(tick, 5)
  window.setTimeout(done, 1)
})
`,
      errors: [
        { data: { name: 'setInterval' }, messageId: 'noRealTimers' },
        { data: { name: 'setTimeout' }, messageId: 'noRealTimers' },
      ],
    },
    {
      code: `
import { setTimeout } from 'node:timers/promises'

test('waits', async () => {
  await setTimeout(50)
})
`,
      errors: [{ messageId: 'noRealTimers' }],
    },
    {
      code: `
test('uses timers', () => {
  jest.useRealTimers()
  setTimeout(done, 1)
})
`,
      errors: [{ messageId: 'noRealTimers' }],
    },
  ],
  valid: [
    {
      code: `
beforeEach(() => {
  jest.useFakeTimers()
})

test('debounces', () => {
  setTimeout(callback, 100)
  jest.runAllTimers()
})
`,
    },
    {
      code: `
test('debounces', () => {
  vi.useFakeTimers()
  setTimeout(callback, 100)
})
`,
    },
    {
      code: `
test('loads', async () => {
  await load()
  expect(state.loaded).toBe(true)
})
`,
    },
    {
      code: `
test('schedules', () => {
  const scheduler = { setTimeout: jest.fn() }
  scheduler.setTimeout(callback, 10)
})
`,
    },
  ],
})
