import { RuleTester } from 'eslint'
import * as parser from 'yaml-eslint-parser'
import * as rule from '../src/rules/no-deprecated-actions.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    parser,
  },
})

ruleTester.run('no-deprecated-actions', rule, {
  invalid: [
    {
      code: `
steps:
  - uses: actions/upload-release-asset@v1
    with:
      asset_path: ./dist/app.zip
`,
      errors: [
        {
          data: { action: 'actions/upload-release-asset', replacement: 'softprops/action-gh-release with files, or gh release upload' },
          line: 3,
          messageId: 'deprecatedAction',
        },
      ],
    },
    {
      code: `
steps:
  - uses: Actions/Setup-Ruby@v1
`,
      errors: [{ messageId: 'deprecatedAction' }],
    },
    {
      code: `
steps:
  - uses: actions-rs/toolchain@v1
  - uses: actions-rs/cargo@v1
`,
      errors: [{ messageId: 'deprecatedAction' }, { messageId: 'deprecatedAction' }],
    },
    {
      code: `
steps:
  - uses: some-org/old-action@v3
`,
      errors: [{ data: { action: 'some-org/old-action', replacement: 'some-org/new-action' }, messageId: 'deprecatedAction' }],
      options: [{ deprecated: { 'some-org/old-action': 'some-org/new-action' } }],
    },
  ],
  valid: [
    {
      code: `
steps:
  - uses: softprops/action-gh-release@v2
  - uses: actions/checkout@v7
  - uses: ruby/setup-ruby@v1
`,
    },
    {
      code: `
steps:
  - uses: actions/create-release@v1
`,
    },
    {
      code: `
steps:
  - run: 'echo uses: actions/upload-release-asset@v1'
`,
    },
  ],
})
