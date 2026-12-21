import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import {
  isBinaryExpressionNode,
  isCallExpressionNode,
  isIdentifierNode,
  isMemberExpressionNode,
  isStringLiteral,
  isTemplateLiteralNode,
} from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow interpolating a raw view uid into a class name or CSS selector',
  },
  messages: {
    noUnescapedUidInClassName:
      'View uids can be fractional (for example `0.25`), so `{{text}}` does not work as a class selector. Escape `{{name}}` before interpolating it.',
  },
  type: 'problem',
}

interface TextPart {
  readonly text: string
  readonly type: 'text'
}

interface ExpressionPart {
  readonly node: unknown
  readonly type: 'expression'
}

type Part = ExpressionPart | TextPart

const escapedNameRegex = /^(?:escaped|safe|sanitized|sanitised|normalized|normalised|encoded)/i

// A class selector directly before the uid, e.g. `.Search-` or `.Viewlet.Search-`, at the start
// of the string or after a combinator, a comma or the end of a previous css rule. Dotted names
// that do not start with a dot, such as the command id `Viewlet.send-`, are not selectors.
const selectorPrefixRegex = /(?:^|[\s,>+~(}])(?:\.-?[A-Z_a-z][\w-]*)+$/

// A class name directly before the uid, e.g. `BoardCardHeight-`, at the start of the string or
// after another class name.
const classNamePrefixRegex = /(?:^|\s)-?[A-Z_a-z][\w-]*$/

const classNameRegex = /className$/i

const isUidName = (name: string): boolean => {
  return (name === 'uid' || name.endsWith('Uid')) && !escapedNameRegex.test(name)
}

const hasType = (node: unknown, type: string): node is { readonly type: string } & Record<string, unknown> => {
  return typeof node === 'object' && node !== null && 'type' in node && node.type === type
}

const getParent = (node: unknown): unknown => {
  return typeof node === 'object' && node !== null && 'parent' in node ? node.parent : undefined
}

// `String(uid)`, `uid.toString()`, `uid!` and `uid as number` still produce the raw uid.
const unwrap = (node: unknown): unknown => {
  if (hasType(node, 'TSNonNullExpression') || hasType(node, 'TSAsExpression')) {
    return unwrap(node.expression)
  }
  if (!isCallExpressionNode(node)) {
    return node
  }
  if (isIdentifierNode(node.callee) && node.callee.name === 'String' && node.arguments.length === 1) {
    return unwrap(node.arguments[0])
  }
  if (
    isMemberExpressionNode(node.callee) &&
    !node.callee.computed &&
    isIdentifierNode(node.callee.property) &&
    node.callee.property.name === 'toString' &&
    node.arguments.length === 0
  ) {
    return unwrap(node.callee.object)
  }
  return node
}

const getUidName = (node: unknown): string | undefined => {
  const unwrapped = unwrap(node)
  if (isIdentifierNode(unwrapped) && isUidName(unwrapped.name)) {
    return unwrapped.name
  }
  if (isMemberExpressionNode(unwrapped) && !unwrapped.computed && isIdentifierNode(unwrapped.property) && isUidName(unwrapped.property.name)) {
    return unwrapped.property.name
  }
  return undefined
}

const isConcatenation = (node: unknown): boolean => {
  return isBinaryExpressionNode(node) && node.operator === '+'
}

const getParts = (node: unknown): readonly Part[] => {
  if (isStringLiteral(node)) {
    return [{ text: node.value, type: 'text' }]
  }
  if (isTemplateLiteralNode(node)) {
    const parts: Part[] = []
    for (const [index, quasi] of node.quasis.entries()) {
      parts.push({ text: quasi.value.cooked ?? quasi.value.raw, type: 'text' })
      if (index < node.expressions.length) {
        parts.push({ node: node.expressions[index], type: 'expression' })
      }
    }
    return parts
  }
  if (isBinaryExpressionNode(node) && node.operator === '+') {
    return [...getParts(node.left), ...getParts(node.right)]
  }
  return [{ node, type: 'expression' }]
}

const getFunctionName = (node: unknown): string | undefined => {
  if (hasType(node, 'FunctionDeclaration')) {
    return isIdentifierNode(node.id) ? node.id.name : undefined
  }
  const parent = getParent(node)
  if (hasType(parent, 'VariableDeclarator') && isIdentifierNode(parent.id)) {
    return parent.id.name
  }
  return undefined
}

const isFunction = (node: unknown): boolean => {
  return hasType(node, 'ArrowFunctionExpression') || hasType(node, 'FunctionExpression') || hasType(node, 'FunctionDeclaration')
}

const getEnclosingFunction = (node: unknown): unknown => {
  let current = getParent(node)
  while (current && !isFunction(current)) {
    current = getParent(current)
  }
  return current
}

const isMergeClassNamesCall = (node: unknown): boolean => {
  if (!isCallExpressionNode(node)) {
    return false
  }
  const callee = isMemberExpressionNode(node.callee) && !node.callee.computed ? node.callee.property : node.callee
  return isIdentifierNode(callee) && callee.name === 'mergeClassNames'
}

const isTransparentParent = (parent: unknown, child: unknown): boolean => {
  if (hasType(parent, 'ConditionalExpression')) {
    return parent.test !== child
  }
  return (
    hasType(parent, 'LogicalExpression') ||
    hasType(parent, 'TemplateLiteral') ||
    isMergeClassNamesCall(parent) ||
    hasType(parent, 'ArrayExpression') ||
    hasType(parent, 'TSAsExpression') ||
    isConcatenation(parent)
  )
}

// The string is stored in a `className` variable or returned from a `get...ClassName` function,
// from where it is typically reused to build a selector. A `className` property of a node is
// not reported: `Search-0.25` is a valid class attribute, only the selector needs escaping.
const isClassNameContext = (node: unknown): boolean => {
  let child = node
  let parent = getParent(child)
  while (isTransparentParent(parent, child)) {
    child = parent
    parent = getParent(child)
  }
  if (hasType(parent, 'VariableDeclarator')) {
    return parent.init === child && isIdentifierNode(parent.id) && classNameRegex.test(parent.id.name)
  }
  if (hasType(parent, 'ReturnStatement') || (hasType(parent, 'ArrowFunctionExpression') && parent.body === child)) {
    const functionNode = hasType(parent, 'ReturnStatement') ? getEnclosingFunction(parent) : parent
    const name = getFunctionName(functionNode)
    return name !== undefined && classNameRegex.test(name)
  }
  return false
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const check = (node: ESTree.Node): void => {
    if (isConcatenation(getParent(node))) {
      return
    }
    const parts = getParts(node)
    let text = ''
    let classNameContext: boolean | undefined
    for (const part of parts) {
      if (part.type === 'text') {
        text += part.text
        continue
      }
      const prefix = text
      text = ''
      const name = getUidName(part.node)
      if (!name || !prefix) {
        continue
      }
      if (!selectorPrefixRegex.test(prefix)) {
        if (!classNamePrefixRegex.test(prefix)) {
          continue
        }
        classNameContext ??= isClassNameContext(node)
        if (!classNameContext) {
          continue
        }
      }
      const fragment = prefix.split(/[\s,>+~(}]/).at(-1) ?? ''
      context.report({
        data: {
          name,
          text: `${fragment}\${${name}}`,
        },
        messageId: 'noUnescapedUidInClassName',
        node: part.node as ESTree.Node,
      })
    }
  }
  return {
    BinaryExpression(node: ESTree.BinaryExpression): void {
      if (node.operator === '+') {
        check(node)
      }
    },
    TemplateLiteral(node: ESTree.TemplateLiteral): void {
      check(node)
    },
  }
}
