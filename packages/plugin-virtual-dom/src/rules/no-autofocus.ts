import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import { getStaticPropertyName, isLiteralNode, isObjectExpressionNode, isPropertyNode, isVirtualDomNode, type PropertyNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow the autofocus attribute on virtual-dom nodes',
  },
  messages: {
    noAutofocus:
      'Remove `autofocus` from the virtual-dom node. The browser blocks autofocus when the document already has a focused element. Manage focus through the focus state and focus commands of the view instead.',
    noAutoFocusProperty:
      '`autoFocus` is not a DOM property, so the virtual-dom renderer sets nothing. Remove it and manage focus through the focus state and focus commands of the view instead.',
  },
  type: 'problem',
}

const autofocusNames = new Set(['autofocus', 'autoFocus'])

const isDisabled = (value: unknown): boolean => {
  return isLiteralNode(value) && value.value === false
}

const getAutofocusProperties = (node: unknown): readonly PropertyNode[] => {
  if (!isObjectExpressionNode(node)) {
    return []
  }
  return node.properties.filter((property): property is PropertyNode => {
    if (!isPropertyNode(property)) {
      return false
    }
    const name = getStaticPropertyName(property)
    return name !== undefined && autofocusNames.has(name) && !isDisabled(property.value)
  })
}

const getSpreadObjects = (node: ESTree.Node): readonly ESTree.Node[] => {
  switch (node.type) {
    case 'ConditionalExpression':
      return [...getSpreadObjects(node.consequent), ...getSpreadObjects(node.alternate)]
    case 'LogicalExpression':
      return [...getSpreadObjects(node.left), ...getSpreadObjects(node.right)]
    case 'ObjectExpression':
      return [node]
    default:
      return []
  }
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    ObjectExpression(node: ESTree.ObjectExpression): void {
      if (!isVirtualDomNode(node)) {
        return
      }
      const spreadObjects = node.properties.flatMap((property) => (property.type === 'SpreadElement' ? getSpreadObjects(property.argument) : []))
      for (const property of [node, ...spreadObjects].flatMap(getAutofocusProperties)) {
        context.report({
          messageId: getStaticPropertyName(property) === 'autoFocus' ? 'noAutoFocusProperty' : 'noAutofocus',
          node: property as unknown as ESTree.Node,
        })
      }
    },
  }
}
