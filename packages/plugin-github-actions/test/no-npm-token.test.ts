import { RuleTester } from 'eslint'
import * as parser from 'yaml-eslint-parser'
import * as rule from '../src/rules/no-npm-token.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2020,
    parser,
  },
})

ruleTester.run('noNpmToken', rule, {
  invalid: [
    {
      code: `
jobs:
  publish:
    runs-on: ubuntu-24.04
    steps:
      - run: npm publish --access public
        env:
          NODE_AUTH_TOKEN: \${{secrets.NPM_TOKEN}}`,
      errors: [{ column: 11, line: 8, messageId: 'noNpmToken' }],
    },
    {
      code: `
jobs:
  publish:
    runs-on: ubuntu-24.04
    steps:
      - run: npm publish --access public
        env:
          NODE_AUTH_TOKEN: \${{ secrets.NPM_TOKEN }}`,
      errors: [{ column: 11, line: 8, messageId: 'noNpmToken' }],
    },
  ],
  valid: [
    {
      code: `
jobs:
  publish:
    runs-on: ubuntu-24.04
    permissions:
      id-token: write
    steps:
      - run: npm publish --access public
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}`,
    },
  ],
})
