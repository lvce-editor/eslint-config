import { RuleTester } from 'eslint'
import * as parser from 'yaml-eslint-parser'
import * as rule from '../src/rules/no-workflow-write-permissions.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2020,
    parser,
  },
})

ruleTester.run('noWorkflowWritePermissions', rule, {
  invalid: [
    {
      code: `permissions:
  contents: read
  pages: write
  id-token: write`,
      errors: [
        {
          data: { permission: 'pages: write' },
          line: 3,
          messageId: 'workflowWritePermission',
        },
        {
          data: { permission: 'id-token: write' },
          line: 4,
          messageId: 'workflowWritePermission',
        },
      ],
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
      - run: echo release`,
      errors: [
        {
          data: { permission: 'contents: write' },
          line: 5,
          messageId: 'workflowWritePermission',
        },
      ],
    },
    {
      code: `
name: CI

permissions: write-all

jobs:
  test:
    runs-on: ubuntu-24.04
    steps:
      - run: npm test`,
      errors: [
        {
          data: { permission: 'write-all' },
          line: 4,
          messageId: 'workflowWritePermission',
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
name: CI

permissions: read-all

jobs:
  test:
    runs-on: ubuntu-24.04
    steps:
      - run: npm test`,
    },
    {
      code: `
name: Deploy

permissions:
  contents: read

jobs:
  deploy:
    permissions:
      id-token: write
      pages: write
    steps:
      - run: echo deploy`,
    },
    {
      code: `
name: Release

jobs:
  create-release:
    permissions:
      contents: write
    steps:
      - run: echo release`,
    },
  ],
})
