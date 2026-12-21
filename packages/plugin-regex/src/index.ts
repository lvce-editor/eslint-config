import type { Linter } from 'eslint'
import * as hoistRegex from './rules/hoist-regex.ts'
import * as noLineStateMutation from './rules/no-line-state-mutation.ts'
import * as requireAnchoredRegex from './rules/require-anchored-regex.ts'

const plugin = {
  configs: {},
  meta: {
    name: 'regex',
    version: '0.0.1',
  },
  rules: {
    'hoist-regex': hoistRegex,
  },
}

const recommended: Linter.Config[] = [
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    plugins: {
      regex: plugin,
    },
    rules: {
      'regex/hoist-regex': 'error',
    },
  },
]

export default recommended

// Rules for syntax highlighting tokenizers, which are regex-based. They have their own `tokenizer` namespace and ship in this package.
const tokenizerPlugin = {
  configs: {},
  meta: {
    name: 'tokenizer',
    version: '0.0.1',
  },
  rules: {
    'no-line-state-mutation': noLineStateMutation,
    'require-anchored-regex': requireAnchoredRegex,
  },
}

export const recommendedTokenizer: Linter.Config[] = [
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    plugins: {
      tokenizer: tokenizerPlugin,
    },
    rules: {
      'tokenizer/no-line-state-mutation': 'error',
      'tokenizer/require-anchored-regex': 'error',
    },
  },
]
