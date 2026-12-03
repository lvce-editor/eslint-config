import { RuleTester } from 'eslint'
import * as parser from 'yaml-eslint-parser'
import * as rule from '../src/rules/upload-artifact-if-no-files-found.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    parser,
  },
})

ruleTester.run('upload-artifact-if-no-files-found', rule, {
  invalid: [
    {
      code: `
steps:
  - uses: actions/upload-artifact@v7
    with:
      name: playwright-report
      path: packages/e2e/playwright-report
`,
      errors: [{ line: 3, messageId: 'requireIfNoFilesFoundError' }],
      output: `
steps:
  - uses: actions/upload-artifact@v7
    with:
      if-no-files-found: error
      name: playwright-report
      path: packages/e2e/playwright-report
`,
    },
    {
      code: `
steps:
  - uses: actions/upload-artifact@v7
    with:
      name: report
      path: report
      if-no-files-found: warn
`,
      errors: [{ line: 7, messageId: 'requireIfNoFilesFoundError' }],
      output: `
steps:
  - uses: actions/upload-artifact@v7
    with:
      name: report
      path: report
      if-no-files-found: error
`,
    },
    {
      code: `
steps:
  - uses: actions/upload-artifact@v7
`,
      errors: [{ messageId: 'requireIfNoFilesFoundError' }],
      output: null,
    },
    {
      code: `
steps:
  - uses: actions/upload-artifact@v7
    with: { name: report, path: report }
`,
      errors: [{ messageId: 'requireIfNoFilesFoundError' }],
      output: null,
    },
  ],
  valid: [
    {
      code: `
steps:
  - uses: actions/upload-artifact@v7
    with:
      name: report
      path: report
      if-no-files-found: error
`,
    },
    {
      code: `
steps:
  - uses: actions/upload-pages-artifact@v5
    with:
      path: dist
`,
    },
    {
      code: `
steps:
  - uses: actions/download-artifact@v8
    with:
      name: report
`,
    },
  ],
})
