import { RuleTester } from 'eslint'
import * as parser from '../src/parser.ts'
import * as rule from '../src/rules/format.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    parser,
  },
})

ruleTester.run('format', rule, {
  invalid: [
    {
      code: 'v26.12.1\n',
      errors: [{ data: { expected: '26.12.1' }, messageId: 'format' }],
      output: '26.12.1\n',
    },
    {
      code: 'v24.15.0',
      errors: [{ messageId: 'format' }],
      output: '24.15.0',
    },
    {
      code: '  26.12.1  \n\n',
      errors: [{ messageId: 'format' }],
      output: '26.12.1\n',
    },
  ],
  valid: [
    {
      code: '26.12.1\n',
    },
    {
      code: '26.12.1',
    },
    {
      code: 'lts/*',
    },
    {
      code: '',
    },
  ],
})
