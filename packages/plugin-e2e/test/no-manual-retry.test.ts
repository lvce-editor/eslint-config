import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-manual-retry.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

ruleTester.run('no-manual-retry', rule, {
  invalid: [
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const markers = Locator('.ScrollBarDiagnostic')
  for (let attempt = 0; attempt < 200; attempt++) {
    try {
      await expect(markers).toHaveCount(120)
      break
    } catch (error) {
      if (attempt === 199) {
        throw error
      }
    }
  }
}
`,
      errors: [{ messageId: 'noPollingLoop' }, { messageId: 'noExpectInTryCatch' }],
    },
    {
      code: `
export const test = async ({ Command }) => {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (Number(await Command.executeExtensionCommand('pendingCount')) > 0) {
      break
    }
  }
}
`,
      errors: [{ messageId: 'noPollingLoop' }],
    },
    {
      code: `
export const test = async ({ Command }) => {
  while (true) {
    const count = await Command.executeExtensionCommand('pendingCount')
    if (count > 0) break
  }
}
`,
      errors: [{ messageId: 'noPollingLoop' }],
    },
    {
      code: `
export const test = async ({ Command }) => {
  let done = false
  do {
    done = await Command.executeExtensionCommand('isDone')
    if (done) {
      break
    }
  } while (!done)
}
`,
      errors: [{ messageId: 'noPollingLoop' }],
    },
    {
      code: `
export const test = async ({ Command }) => {
  const deadline = Date.now() + 120_000
  while (Date.now() < deadline) {
    await Command.executeExtensionCommand('poll')
  }
}
`,
      errors: [{ messageId: 'noPollingLoop' }],
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  try {
    await expect(Locator('.Dialog')).toBeVisible()
  } catch {
    await expect(Locator('.Error')).toBeVisible()
  }
}
`,
      errors: [{ messageId: 'noExpectInTryCatch' }],
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  try {
    if (true) {
      await expect(Locator('.Dialog')).toBeVisible()
    }
  } catch (error) {
    reportError(error)
  } finally {
    await close()
  }
}
`,
      errors: [{ messageId: 'noExpectInTryCatch' }],
    },
    {
      code: `
const waitForTasks = async (api, count) => {
  const deadline = Date.now() + 120_000
  while (true) {
    try {
      await api.expect(api.Locator('.ChatTaskStatus-completed')).toHaveCount(count)
      break
    } catch (error) {
      if (Date.now() >= deadline) {
        throw error
      }
    }
  }
}
`,
      errors: [{ messageId: 'noPollingLoop' }, { messageId: 'noExpectInTryCatch' }],
    },
  ],
  valid: [
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const completions = Locator('.EditorCompletion')
  try {
    await expect(completions).toBeVisible()
  } catch {
    throw new Error('completion widget should be visible after toggling')
  }
}
`,
    },
    {
      code: `
export const test = async ({ About, expect, Locator }) => {
  const dialog = await About.open()
  try {
    await expect(Locator('.DialogHeading')).toHaveText('About')
  } finally {
    await About.close()
  }
}
`,
    },
    {
      code: `
export const test = async ({ Editor }) => {
  for (let index = 0; index < 8; index++) {
    await Editor.type('a')
  }
}
`,
    },
    {
      code: `
export const test = async ({ FileSystem }) => {
  for (const file of ['a.txt', 'b.txt']) {
    if (file === 'b.txt') {
      break
    }
    await FileSystem.writeFile(file, '')
  }
}
`,
    },
    {
      code: `
export const test = async ({ Editor }) => {
  for (let index = 0; index < 3; index++) {
    for (const key of ['a', 'b']) {
      if (key === 'b') {
        break
      }
      await Editor.type(key)
    }
  }
}
`,
    },
    {
      code: `
export const test = async ({ Editor }) => {
  for (let index = 0; index < 3; index++) {
    switch (index) {
      case 1:
        await Editor.type('b')
        break
      default:
        await Editor.type('a')
    }
  }
}
`,
    },
    {
      code: `
export const test = async () => {
  const lines = []
  for (let index = 0; index < 100; index++) {
    if (index > 50) {
      break
    }
    lines.push(index)
  }
}
`,
    },
    {
      code: `
export const test = async () => {
  for (let index = 0; index < 3; index++) {
    const callback = async () => {
      await work()
    }
    if (index === 2) {
      break
    }
  }
}
`,
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  try {
    await setup()
  } catch (error) {
    await expect(Locator('.Error')).toBeVisible()
  }
}
`,
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  try {
    const assertVisible = async () => {
      await expect(Locator('.Dialog')).toBeVisible()
    }
    await run(assertVisible)
  } catch {}
}
`,
    },
  ],
})
