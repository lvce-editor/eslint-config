import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

const isMockRpcVariable = (declaration: ESTree.VariableDeclarator): boolean => {
  return declaration.id.type === 'Identifier' && declaration.id.name === 'mockRpc'
}

const isRegisterMockRpcCall = (expression: ESTree.Expression | null | undefined): boolean => {
  return (
    expression?.type === 'CallExpression' &&
    expression.callee.type === 'MemberExpression' &&
    expression.callee.property.type === 'Identifier' &&
    expression.callee.property.name === 'registerMockRpc'
  )
}

const shouldUseUsing = (node: ESTree.VariableDeclaration): boolean => {
  return node.declarations.some((declaration) => isMockRpcVariable(declaration) && isRegisterMockRpcCall(declaration.init))
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Enforce using with mockRpc registration',
  },
  messages: {
    preferUsingMockRpc: 'Use `using` with `mockRpc`.',
  },
  type: 'problem',
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    VariableDeclaration(node: ESTree.VariableDeclaration & Rule.NodeParentExtension): void {
      if (!shouldUseUsing(node) || node.kind === 'using') {
        return
      }
      context.report({
        messageId: 'preferUsingMockRpc',
        node,
      })
    },
  }
}
