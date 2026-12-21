import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-imports.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2020,
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('no-imports', rule, {
  invalid: [
    {
      code: `import { helper } from './helper.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import type { Helper } from './helper.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { test } from '@lvce-editor/test-with-playwright'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { type Test, test } from '@lvce-editor/test-with-playwright'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import '@lvce-editor/test-with-playwright'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      // another test file in the same directory
      code: `import { test } from './sample.hello-world.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      // the underscore must be the first character of the file name
      code: `import { helper } from './shared_helper.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { helper } from '../_shared.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { helper } from '../helpers/_shared.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { helper } from './helpers/_shared.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { helper } from './_helpers/shared.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { helper } from './_helpers/_shared.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { helper } from './helpers/../_shared.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { helper } from '././_shared.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { helper } from '/_shared.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { helper } from './_shared'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import fixture from './_fixture.json' with { type: 'json' }`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { helper } from './_shared.ts?raw'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { helper } from '_shared.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { helper } from '_shared'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { helper } from '@lvce-editor/_shared.ts'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import { readFile } from 'node:fs/promises'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `import type { Page } from '@playwright/test'`,
      errors: [{ messageId: 'noImports' }],
    },
    {
      code: `
import type { Test } from '@lvce-editor/test-with-playwright'
import { setPrompt } from './_shared.ts'
import { helper } from './helper.ts'
import { execa } from 'execa'
`,
      errors: [
        { line: 4, messageId: 'noImports' },
        { line: 5, messageId: 'noImports' },
      ],
    },
  ],
  valid: [
    {
      code: `export const test = async () => {}`,
    },
    {
      code: `import type { Test } from '@lvce-editor/test-with-playwright'`,
    },
    {
      code: `import { type Test } from '@lvce-editor/test-with-playwright'`,
    },
    {
      code: `import type * as PlaywrightTypes from '@lvce-editor/test-with-playwright'`,
    },
    {
      code: `import { setPrompt, useMockDataAndShowClaude } from './_claude.virtual-dom-view.shared.ts'`,
    },
    {
      code: `import { waitForState } from './_waitForState.ts'`,
    },
    {
      code: `import { openAbout } from './_about.js'`,
    },
    {
      code: `import { openAbout } from './_about.mjs'`,
    },
    {
      code: `import type { Fixture } from './_shared.ts'`,
    },
    {
      code: `import { type Fixture, createFixture } from './_shared.ts'`,
    },
    {
      code: `import * as Shared from './_shared.ts'`,
    },
    {
      code: `import shared from './_shared.ts'`,
    },
    {
      code: `import './_setup.ts'`,
    },
    {
      code: `import { helper } from './__shared.ts'`,
    },
    {
      code: `
import type { Test } from '@lvce-editor/test-with-playwright'
import {
  setPrompt,
  useMockDataAndShowClaude,
} from './_claude.virtual-dom-view.shared.ts'
import { waitForState } from './_waitForState.ts'

export const test: Test = async ({ Command }) => {
  await useMockDataAndShowClaude(Command)
  await setPrompt(Command, 'hello')
  await waitForState(Command)
}
`,
    },
  ],
})
