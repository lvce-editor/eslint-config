import type { AST, Linter } from 'eslint'

const createProgram = (): AST.Program => {
  return {
    body: [],
    comments: [],
    loc: {
      end: {
        column: 0,
        line: 1,
      },
      start: {
        column: 0,
        line: 1,
      },
    },
    range: [0, 0],
    sourceType: 'script',
    tokens: [],
    type: 'Program',
  }
}

export const parseForESLint = (): Linter.ESLintParseResult => {
  return {
    ast: createProgram(),
    services: {
      isNvmrc: true,
    },
    visitorKeys: {
      Program: ['body'],
    },
  }
}

export const meta = {
  name: 'nvmrc-parser',
  version: '0.0.1',
}
