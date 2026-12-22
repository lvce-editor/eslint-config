import type { Rule } from 'eslint'
import type { AST } from 'yaml-eslint-parser'
import { getSourceCode } from 'eslint-compat-utils'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow the long-lived NPM_TOKEN secret; publish with npm trusted publishing (OIDC)',
  },

  messages: {
    noNpmToken: 'Do not use secrets.NPM_TOKEN; publish with npm trusted publishing (OIDC) instead',
  },

  type: 'problem',
} as const

const NPM_TOKEN_REFERENCE = /\$\{\{\s*secrets\.NPM_TOKEN\s*\}\}/

export const create = (context: Rule.RuleContext): Record<string, (node: AST.YAMLPair) => void> => {
  const sourceCode = getSourceCode(context)
  if (!sourceCode.parserServices?.isYAML) {
    return {}
  }

  return {
    YAMLPair(node: AST.YAMLPair): void {
      if (!node.value || typeof node.value !== 'object' || !('type' in node.value) || node.value.type !== 'YAMLScalar') {
        return
      }
      const nodeValue = node.value.value
      if (typeof nodeValue === 'string' && NPM_TOKEN_REFERENCE.test(nodeValue)) {
        context.report({
          messageId: 'noNpmToken',
          node,
        })
      }
    },
  }
}
