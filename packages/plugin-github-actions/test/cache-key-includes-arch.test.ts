import { RuleTester } from 'eslint'
import * as parser from 'yaml-eslint-parser'
import * as rule from '../src/rules/cache-key-includes-arch.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    parser,
  },
})

ruleTester.run('cache-key-includes-arch', rule, {
  invalid: [
    {
      code: `
jobs:
  ci:
    steps:
      - uses: actions/cache@v6
        with:
          path: '**/node_modules'
          key: \${{ runner.os }}-cacheNodeModules-\${{ steps.nodeModulesCacheKey.outputs.value }}
`,
      errors: [{ line: 8, messageId: 'missingArch' }],
      output: `
jobs:
  ci:
    steps:
      - uses: actions/cache@v6
        with:
          path: '**/node_modules'
          key: \${{ runner.os }}-\${{ runner.arch }}-cacheNodeModules-\${{ steps.nodeModulesCacheKey.outputs.value }}
`,
    },
    {
      code: `
steps:
  - uses: actions/cache/restore@v6
    with:
      path: |
        node_modules
        packages/*/node_modules
      key: "\${{runner.os}}-node-\${{ hashFiles('**/package-lock.json') }}"
`,
      errors: [{ messageId: 'missingArch' }],
      output: `
steps:
  - uses: actions/cache/restore@v6
    with:
      path: |
        node_modules
        packages/*/node_modules
      key: "\${{runner.os}}-\${{ runner.arch }}-node-\${{ hashFiles('**/package-lock.json') }}"
`,
    },
    {
      code: `
steps:
  - uses: actions/cache@v6
    with:
      path: node_modules
      key: node-modules-\${{ hashFiles('package-lock.json') }}
`,
      errors: [{ messageId: 'missingArch' }],
      output: null,
    },
  ],
  valid: [
    {
      code: `
steps:
  - uses: actions/cache@v6
    with:
      path: '**/node_modules'
      key: \${{ runner.os }}-\${{ runner.arch }}-cacheNodeModules-\${{ steps.nodeModulesCacheKey.outputs.value }}
`,
    },
    {
      code: `
steps:
  - uses: actions/cache@v6
    with:
      path: extensions
      key: builtinExtensions-\${{ steps.builtinExtensionsCacheKey.outputs.value }}
`,
    },
    {
      code: `
steps:
  - uses: actions/setup-node@v6
    with:
      path: node_modules
      key: \${{ runner.os }}
`,
    },
    {
      code: `
steps:
  - uses: actions/cache@v6
    with:
      path: node_modules
`,
    },
    {
      code: `
steps:
  - run: npm ci
`,
    },
  ],
})
