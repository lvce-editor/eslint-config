import type { Linter } from 'eslint'
import json from '@eslint/json'
import * as parser from './parser.ts'
import * as enginesMatchNvmrc from './rules/engines-match-nvmrc.ts'
import * as format from './rules/format.ts'
import * as validVersion from './rules/valid-version.ts'

const plugin = {
  configs: {},
  meta: {
    name: 'nvmrc',
    version: '0.0.1',
  },
  rules: {
    'engines-match-nvmrc': enginesMatchNvmrc,
    format,
    'insecure-version': validVersion.insecureVersionRule,
    'valid-version': validVersion,
  },
}

const recommended: Linter.Config[] = [
  {
    files: ['**/.nvmrc'],
    languageOptions: {
      parser,
    },
    plugins: {
      nvmrc: plugin,
    },
    rules: {
      'nvmrc/format': 'error',
      'nvmrc/insecure-version': 'error',
      'nvmrc/valid-version': 'error',
    },
  },
  {
    files: ['**/package.json'],
    language: 'json/json',
    plugins: {
      json,
      nvmrc: plugin,
    },
    rules: {
      'nvmrc/engines-match-nvmrc': 'error',
    },
  },
]

export default recommended
