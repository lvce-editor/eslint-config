import type { Rule } from 'eslint'
import type { AST } from 'yaml-eslint-parser'
import { getSourceCode } from 'eslint-compat-utils'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow write permissions at workflow level',
  },

  messages: {
    workflowWritePermission:
      'Workflow-level permission {{permission}} grants write access to every job; set top-level permissions to contents: read and grant write only on the job that needs it',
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

  return {
    YAMLPair(node: AST.YAMLPair): void {
      if (!node.key || node.key.type !== 'YAMLScalar' || node.key.value !== 'permissions' || !node.value || !isTopLevelPair(node)) {
        return
      }
      if (node.value.type === 'YAMLScalar' && node.value.value === 'write-all') {
        context.report({
          data: {
            permission: 'write-all',
          },
          messageId: 'workflowWritePermission',
          node: node.value,
        })
        return
      }
      if (node.value.type !== 'YAMLMapping') {
        return
      }
      for (const pair of node.value.pairs) {
        if (!pair.key || pair.key.type !== 'YAMLScalar' || typeof pair.key.value !== 'string') {
          continue
        }
        if (pair.value && pair.value.type === 'YAMLScalar' && pair.value.value === 'write') {
          context.report({
            data: {
              permission: `${pair.key.value}: write`,
            },
            messageId: 'workflowWritePermission',
            node: pair,
          })
        }
      }
    },
  }
}
