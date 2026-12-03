import { RuleTester } from 'eslint'
import * as rule from '../src/rules/require-name-matches-filename.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

ruleTester.run('require-name-matches-filename', rule, {
  invalid: [
    {
      code: `export const name = 'viewlet.explorer-delete-last-file'`,
      errors: [{ data: { actual: 'viewlet.explorer-delete-last-file', expected: 'viewlet.explorer-delete-file' }, messageId: 'nameMismatch' }],
      filename: '/repo/packages/e2e/src/viewlet.explorer-delete-file.ts',
      output: `export const name = 'viewlet.explorer-delete-file'`,
    },
    {
      code: `export const name = "viewlet.editor-auto-save-after-delay"`,
      errors: [{ messageId: 'nameMismatch' }],
      filename: '/repo/packages/e2e/src/editor.auto-save-after-delay.ts',
      output: `export const name = "editor.auto-save-after-delay"`,
    },
    {
      code: 'export const name = `copy-paste`',
      errors: [{ messageId: 'nameMismatch' }],
      filename: '/repo/packages/e2e/src/find-widget-buttons-disabled.ts',
      output: 'export const name = `find-widget-buttons-disabled`',
    },
    {
      code: `export const skip = 1, name = 'other'`,
      errors: [{ messageId: 'nameMismatch' }],
      filename: 'C:\\repo\\e2e\\about.open.js',
      output: `export const skip = 1, name = 'about.open'`,
    },
  ],
  valid: [
    {
      code: `export const name = 'about.accessibility'`,
      filename: '/repo/packages/e2e/src/about.accessibility.ts',
    },
    {
      code: 'export const name = `about.accessibility`',
      filename: '/repo/packages/e2e/src/about.accessibility.ts',
    },
    {
      code: `const name = 'something-else'`,
      filename: '/repo/packages/e2e/src/about.accessibility.ts',
    },
    {
      code: `export let name = 'something-else'`,
      filename: '/repo/packages/e2e/src/about.accessibility.ts',
    },
    {
      code: `const prefix = 'about'
export const name = prefix + '.open'`,
      filename: '/repo/packages/e2e/src/about.close.ts',
    },
    {
      code: 'const prefix = "about"\nexport const name = `${prefix}.open`',
      filename: '/repo/packages/e2e/src/about.close.ts',
    },
    {
      code: `export const name = 'anything'`,
    },
  ],
})
