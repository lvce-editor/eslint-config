import { RuleTester } from 'eslint'
import * as parser from 'yaml-eslint-parser'
import * as rule from '../src/rules/require-permissions.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2020,
    parser,
  },
})

ruleTester.run('requirePermissions', rule, {
  invalid: [
    {
      code: `
name: CI

jobs:
  test:
    runs-on: ubuntu-24.04
    steps:
      - run: npm test`,
      errors: [
        {
          line: 1,
          messageId: 'missingPermissions',
        },
      ],
    },
    {
      code: `
name: CI

jobs:
  test:
    runs-on: ubuntu-24.04
    permissions:
      contents: read
    steps:
      - run: npm test`,
      errors: [
        {
          line: 1,
          messageId: 'missingPermissions',
        },
      ],
    },
  ],
  valid: [
    {
      code: `
name: CI

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-24.04
    steps:
      - run: npm test`,
    },
    {
      code: `
name: Release

permissions:
  contents: write

jobs:
  release:
    runs-on: ubuntu-24.04
    steps:
      - run: gh release create v1.0.0`,
    },
    {
      code: `
name: Empty permissions

permissions: {}

jobs:
  test:
    runs-on: ubuntu-24.04
    steps:
      - run: npm test`,
    },
  ],
})
