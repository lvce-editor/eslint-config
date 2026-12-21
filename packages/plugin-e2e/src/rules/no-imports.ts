import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

const allowedTypeImportSource = '@lvce-editor/test-with-playwright'

// The test runner does not run files whose name starts with an underscore as tests,
// so shared code can live in such a file in the same directory as the tests.
const helperImportSourceRegex = /^\.\/_[^/\\]*\.(?:js|mjs|ts)$/

interface ImportDeclaration extends ESTree.BaseNode {
  readonly importKind?: 'type' | 'value'
  readonly source: ESTree.Literal
  readonly specifiers: readonly ImportSpecifier[]
  readonly type: 'ImportDeclaration'
}

interface ImportSpecifier extends ESTree.BaseNode {
  readonly importKind?: 'type' | 'value'
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description:
      'Disallow imports in e2e tests except underscore-prefixed helper files next to the test and type imports from @lvce-editor/test-with-playwright',
  },
  messages: {
    noImports:
      "E2E tests must be self-contained. Only helper files next to the test whose name starts with an underscore, such as './_shared.ts', and type imports from @lvce-editor/test-with-playwright can be imported. The test runner does not run files that start with an underscore as tests.",
  },
  type: 'problem',
}

const isHelperImport = (node: ImportDeclaration): boolean => {
  const { value } = node.source
  return typeof value === 'string' && helperImportSourceRegex.test(value)
}

const isAllowedTypeImport = (node: ImportDeclaration): boolean => {
  if (node.source.value !== allowedTypeImportSource) {
    return false
  }
  if (node.importKind === 'type') {
    return true
  }
  return node.specifiers.length > 0 && node.specifiers.every((specifier) => specifier.importKind === 'type')
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    ImportDeclaration(node: ImportDeclaration): void {
      if (isHelperImport(node) || isAllowedTypeImport(node)) {
        return
      }
      context.report({
        messageId: 'noImports',
        node,
      })
    },
  }
}
