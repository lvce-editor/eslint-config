import type { Rule } from 'eslint'
import type { AST } from 'yaml-eslint-parser'
import { getSourceCode } from 'eslint-compat-utils'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require an explicit top-level permissions block in workflows',
  },

  messages: {
    missingPermissions:
      'Workflow must declare a top-level permissions block so GITHUB_TOKEN is not write-enabled by default, for example permissions: contents: read',
  },

  type: 'problem',
} as const

const isTopLevelPair = (node: AST.YAMLPair): boolean => {
  return node.parent.parent.type === 'YAMLDocument'
}

export const create = (context: Rule.RuleContext): Record<string, (node: AST.YAMLPair) => void> => {
  const sourceCode = getSourceCode(context)
  if (!sourceCode.parserServices?.isYAML) {
    return {}
  }

  let hasTopLevelPermissions = false

  return {
    'Program:exit'(): void {
      if (!hasTopLevelPermissions) {
        context.report({
          loc: {
            end: { column: 0, line: 1 },
            start: { column: 0, line: 1 },
          },
          messageId: 'missingPermissions',
        })
      }
    },

    YAMLPair(node: AST.YAMLPair): void {
      if (node.key && node.key.type === 'YAMLScalar' && node.key.value === 'permissions' && isTopLevelPair(node)) {
        hasTopLevelPermissions = true
      }
    },
  }
}
