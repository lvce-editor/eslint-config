import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-uncleared-timer.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('no-uncleared-timer', rule, {
  invalid: [
    {
      code: `setInterval(update, 1000)`,
      errors: [{ messageId: 'discardedInterval' }],
    },
    {
      code: `void setInterval(update, 1000)`,
      errors: [{ messageId: 'discardedInterval' }],
    },
    {
      code: `
const start = () => {
  globalThis.setInterval(update, 1000)
}
clearInterval(other)
`,
      errors: [{ messageId: 'discardedInterval' }],
    },
    {
      code: `self.setInterval(update, 1000)`,
      errors: [{ messageId: 'discardedInterval' }],
    },
    {
      code: `window.setInterval(update, 1000)`,
      errors: [{ messageId: 'discardedInterval' }],
    },
    {
      code: `
const intervals: Record<number, ReturnType<typeof setInterval>> = Object.create(null)
export const start = (uid: number): void => {
  intervals[uid] = setInterval(() => update(uid), 1000)
}
`,
      errors: [{ data: { clearName: 'clearInterval' }, messageId: 'storedIntervalNeverCleared' }],
    },
    {
      code: `
export const start = () => {
  const interval = setInterval(update, 1000)
  return interval
}
`,
      errors: [{ messageId: 'storedIntervalNeverCleared' }],
    },
    {
      code: `
let timer: ReturnType<typeof setTimeout> | undefined
export const schedule = (): void => {
  timer = setTimeout(run, 100)
}
`,
      errors: [{ data: { clearName: 'clearTimeout' }, messageId: 'storedTimerNeverCleared' }],
    },
    {
      code: `
const state = { timer: 0 }
export const schedule = (): void => {
  state.timer = setTimeout(run, 100) as unknown as number
}
`,
      errors: [{ messageId: 'storedTimerNeverCleared' }],
    },
    {
      code: `
const timers = new Map<number, ReturnType<typeof setTimeout>>()
export const schedule = (uid: number): void => {
  timers.set(uid, globalThis.setTimeout(run, 100))
}
`,
      errors: [{ messageId: 'storedTimerNeverCleared' }],
    },
    {
      code: `
const timers: number[] = []
export const schedule = (): void => {
  const timer = setTimeout(run, 100)
  timers.push(timer)
}
`,
      errors: [{ messageId: 'storedTimerNeverCleared' }],
    },
    {
      code: `
const pending = new Map<number, { readonly timer: number }>()
export const schedule = (uid: number): void => {
  pending.set(uid, { timer: setTimeout(run, 100) })
}
`,
      errors: [{ messageId: 'storedTimerNeverCleared' }],
    },
    {
      code: `
const pendingUpdates = new Map<number, PendingUpdate>()

const schedule = (uid: number): void => {
  const previous = pendingUpdates.get(uid)
  if (previous) {
    clearTimeout(previous.timer)
  }
  const run = (): void => {
    pendingUpdates.delete(uid)
  }
  const timer = setTimeout(run, 100)
  pendingUpdates.set(uid, { run, timer })
}
`,
      errors: [{ data: { clearName: 'clearTimeout', target: 'pendingUpdates' }, messageId: 'storedTimerOnlyRescheduled' }],
    },
    {
      code: `
let frame = 0
export const scheduleRender = (): void => {
  frame = requestAnimationFrame(render)
}
`,
      errors: [{ data: { clearName: 'cancelAnimationFrame' }, messageId: 'storedTimerNeverCleared' }],
    },
    {
      code: `
const callbacks = new Set<number>()
export const scheduleIdle = (): void => {
  callbacks.add(self.requestIdleCallback(run))
}
clearTimeout(other)
`,
      errors: [{ data: { clearName: 'cancelIdleCallback' }, messageId: 'storedTimerNeverCleared' }],
    },
  ],
  valid: [
    {
      code: `
const interval = setInterval(update, 1000)
export const dispose = (): void => {
  clearInterval(interval)
}
`,
    },
    {
      code: `setTimeout(run, 100)`,
    },
    {
      code: `
export const wait = (ms: number): Promise<void> => {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}
`,
    },
    {
      code: `
export const run = async (): Promise<void> => {
  const timer = setTimeout(onTimeout, 100)
  try {
    await work()
  } finally {
    clearTimeout(timer)
  }
}
`,
    },
    {
      code: `
export const run = (): void => {
  const timer = setTimeout(onTimeout, 100)
  log(timer)
}
`,
    },
    {
      code: `requestAnimationFrame(render)`,
    },
    {
      code: `
let timer: ReturnType<typeof setTimeout> | undefined
export const schedule = (): void => {
  timer = setTimeout(run, 100)
}
export const dispose = (): void => {
  clearTimeout(timer)
}
`,
    },
    {
      code: `
const pendingUpdates = new Map<number, PendingUpdate>()

export const clear = (): void => {
  for (const { timer } of pendingUpdates.values()) {
    clearTimeout(timer)
  }
  pendingUpdates.clear()
}

const schedule = (uid: number): void => {
  const previous = pendingUpdates.get(uid)
  if (previous) {
    clearTimeout(previous.timer)
  }
  const timer = setTimeout(run, 100)
  pendingUpdates.set(uid, { run, timer })
}
`,
    },
    {
      code: `
const timers = new Map<number, ReturnType<typeof setTimeout>>()
export const schedule = (uid: number): void => {
  timers.set(uid, setTimeout(run, 100))
}
export const dispose = (uid: number): void => {
  clearTimeout(timers.get(uid))
  timers.delete(uid)
}
`,
    },
    {
      code: `
const timers: number[] = []
export const schedule = (): void => {
  timers.push(setTimeout(run, 100))
}
export const dispose = (): void => {
  timers.forEach((timer) => clearTimeout(timer))
}
`,
    },
    {
      code: `
import * as DismissalState from './DismissalState.ts'
export const schedule = (uid: number): void => {
  const timeout = setTimeout(run, 100)
  DismissalState.set(uid, { timeout })
}
`,
    },
    {
      code: `
const setTimeout = (fn: () => void): number => 0
let timer = 0
export const schedule = (): void => {
  timer = setTimeout(run)
}
`,
    },
    {
      code: `
let frame = 0
export const scheduleRender = (): void => {
  frame = window.requestAnimationFrame(render)
}
export const dispose = (): void => {
  cancelAnimationFrame(frame)
}
`,
    },
  ],
})
