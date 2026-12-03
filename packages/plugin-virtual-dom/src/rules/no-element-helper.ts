import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import { getVirtualDomElementName, isIdentifierNode, isMemberExpressionNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow element helpers for creating virtual DOM nodes',
  },
  messages: {
    noElementHelper: 'Create virtual DOM nodes directly as plain objects and arrays instead of using `{{name}}(...)` and flattening a nested tree.',
  },
  type: 'problem',
}

// Tree helpers seen in LVCE repositories: element(type, props, children) and local VirtualDom.ts
// modules exporting node(type, props, children), called as node(...) or Dom.node(...).
const treeHelperNames = new Set(['element', 'node'])

const getHelperName = (callee: unknown): string | undefined => {
  if (isIdentifierNode(callee)) {
    return callee.name
  }
  if (isMemberExpressionNode(callee) && !callee.computed && isIdentifierNode(callee.property)) {
    return callee.property.name
  }
  return undefined
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    CallExpression(node: ESTree.CallExpression): void {
      const name = getHelperName(node.callee)
      if (!name || !treeHelperNames.has(name) || !getVirtualDomElementName(node.arguments[0])) {
        return
      }
      context.report({
        data: { name },
        messageId: 'noElementHelper',
        node,
      })
    },
  }
}
