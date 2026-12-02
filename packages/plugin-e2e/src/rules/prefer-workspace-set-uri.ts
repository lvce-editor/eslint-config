import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Prefer Workspace.setUri over Workspace.setPath in E2E tests',
  },
  messages: {
    preferWorkspaceSetUri: 'Use Workspace.setUri with a workspace URI instead of Workspace.setPath.',
  },
  type: 'suggestion',
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    CallExpression(node: ESTree.SimpleCallExpression): void {
      const { callee } = node
      if (callee.type !== 'MemberExpression' || callee.object.type !== 'Identifier' || callee.object.name !== 'Workspace') {
        return
      }
      const { computed, property } = callee
      const isSetPath = computed
        ? property.type === 'Literal' && property.value === 'setPath'
        : property.type === 'Identifier' && property.name === 'setPath'
      if (isSetPath) {
        context.report({ messageId: 'preferWorkspaceSetUri', node: property })
      }
    },
  }
}
