import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/require-skip-reason.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('require-skip-reason', rule, {
  invalid: [
    {
      code: `
export const name = 'viewlet.explorer-copy'

export const skip = 1

export const test = async () => {}
`,
      errors: [{ messageId: 'requireSkipReason' }],
    },
    {
      code: `export const skip = ['webkit']`,
      errors: [{ messageId: 'requireSkipReason' }],
    },
    {
      code: `export const skip = true`,
      errors: [{ messageId: 'requireSkipReason' }],
    },
    {
      code: `export const skip = navigator.platform === 'Win32'`,
      errors: [{ messageId: 'requireSkipReason' }],
    },
    {
      code: `
// eslint-disable-next-line no-undef
export const skip = 1
`,
      errors: [{ messageId: 'requireSkipReason' }],
    },
    {
      code: `
// webkit clipboard permissions are flaky

export const skip = ['webkit']
`,
      errors: [{ messageId: 'requireSkipReason' }],
    },
    {
      code: `
//
export const skip = 1
`,
      errors: [{ messageId: 'requireSkipReason' }],
    },
    {
      code: `
export const skip = 1
// this comment belongs to the next export
export const test = async () => {}
`,
      errors: [{ messageId: 'requireSkipReason' }],
    },
  ],
  valid: [
    {
      code: `
// Deferred: folder copy name collisions are not handled yet.
export const skip = 1
`,
    },
    {
      code: `
/**
 * webkit does not support the clipboard API in CI.
 */
export const skip = ['webkit']
`,
    },
    {
      code: `export const skip = ['firefox'] as const // https://github.com/lvce-editor/lvce-editor/issues/123`,
    },
    {
      code: `
// flaky on firefox because of focus handling
// eslint-disable-next-line no-undef
export const skip = ['firefox']
`,
    },
    {
      code: `export const skip = 0`,
    },
    {
      code: `export const skip = false`,
    },
    {
      code: `const skip = 1`,
    },
    {
      code: `export const name = 'about.open'`,
    },
  ],
})
