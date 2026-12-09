import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import {
  getProperty,
  isArrayExpressionNode,
  isIdentifierNode,
  isLiteralNode,
  isMemberExpressionNode,
  isObjectExpressionNode,
  isStringLiteral,
  type ObjectExpressionNode,
} from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description:
      'Require event listener options for handlers with specific browser event behavior: preventDefault for context menu, dragover and drop handlers, passive for wheel handlers',
  },
  messages: {
    requirePassive: '`{{name}}` event listeners must set `passive` to `true`.',
    requirePreventDefault: '`{{name}}` event listeners must set `preventDefault` to `true`.',
  },
  type: 'problem',
}

const handlersRequiringPreventDefault = new Set(['handleDragOver', 'handleDrop'])

// Context menu handlers are matched by prefix so that variants such as
// `handleContextMenuWelcome` are covered as well.
const contextMenuHandlerPrefix = 'handleContextMenu'

const handlersRequiringPassive = new Set(['handleWheel'])

const lowerCaseFirstLetter = (value: string): string => {
  return value.charAt(0).toLowerCase() + value.slice(1)
}

// The handler identity is taken from `params[0]` when it is a string literal, e.g.
// `{ name: DomEventListenersFunctions.HandleWheel, params: ['handleWheel', ...] }`.
// Otherwise `name` is used, either as a string literal or as a member expression
// such as `DomEventListenersFunctions.HandleDragOver`.
const getHandlerName = (node: ObjectExpressionNode): string | undefined => {
  const paramsProperty = getProperty(node, 'params')
  if (paramsProperty && isArrayExpressionNode(paramsProperty.value)) {
    const [firstParam] = paramsProperty.value.elements
    if (isStringLiteral(firstParam)) {
      return firstParam.value
    }
  }
  const nameProperty = getProperty(node, 'name')
  if (!nameProperty) {
    return undefined
  }
  if (isStringLiteral(nameProperty.value)) {
    return nameProperty.value.value
  }
  if (isMemberExpressionNode(nameProperty.value) && !nameProperty.value.computed && isIdentifierNode(nameProperty.value.property)) {
    return lowerCaseFirstLetter(nameProperty.value.property.name)
  }
  return undefined
}

const requiresPreventDefault = (handlerName: string): boolean => {
  return handlersRequiringPreventDefault.has(handlerName) || handlerName.startsWith(contextMenuHandlerPrefix)
}

const requiresPassive = (handlerName: string): boolean => {
  return handlersRequiringPassive.has(handlerName)
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const requireLiteralTrue = (node: ObjectExpressionNode, key: string, messageId: string, handlerName: string): void => {
    const property = getProperty(node, key)
    if (property && isLiteralNode(property.value) && property.value.value === true) {
      return
    }
    context.report({
      data: {
        name: handlerName,
      },
      messageId,
      node: property ? (property.value as ESTree.Node) : node,
    })
  }
  return {
    ObjectExpression(node: ESTree.ObjectExpression): void {
      if (!isObjectExpressionNode(node) || !getProperty(node, 'params')) {
        return
      }
      const handlerName = getHandlerName(node)
      if (!handlerName) {
        return
      }
      if (requiresPreventDefault(handlerName)) {
        requireLiteralTrue(node, 'preventDefault', 'requirePreventDefault', handlerName)
      }
      if (requiresPassive(handlerName)) {
        requireLiteralTrue(node, 'passive', 'requirePassive', handlerName)
      }
    },
  }
}
