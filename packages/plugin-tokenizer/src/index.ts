import type { Linter } from 'eslint'
import * as noLineStateMutation from './rules/no-line-state-mutation.ts'

const plugin = {
  configs: {},
  meta: {
    name: 'tokenizer',
    version: '0.0.1',
  },
  rules: {
    'no-line-state-mutation': noLineStateMutation,
  },
}

const recommended: Linter.Config[] = [
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    plugins: {
      tokenizer: plugin,
    },
    rules: {
      'tokenizer/no-line-state-mutation': 'error',
    },
  },
]

export default recommended
