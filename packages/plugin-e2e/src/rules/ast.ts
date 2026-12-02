import type { SourceCode } from 'eslint'
import type * as ESTree from 'estree'

export type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.FunctionDeclaration | ESTree.FunctionExpression

export const isNode = (value: unknown): value is ESTree.Node => {
  return typeof value === 'object' && value !== null && 'type' in value && typeof value.type === 'string'
}

export const isFunctionNode = (node: ESTree.Node | null | undefined): node is FunctionNode => {
  return node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionDeclaration' || node?.type === 'FunctionExpression'
}

export const getChildNodes = (node: ESTree.Node, visitorKeys: SourceCode.VisitorKeys): readonly ESTree.Node[] => {
  const children: ESTree.Node[] = []
  const record = node as unknown as Record<string, unknown>
  const keys = visitorKeys[node.type] ?? []
  for (const key of keys) {
    const value = record[key]
    if (Array.isArray(value)) {
      for (const item of value) {
        if (isNode(item)) {
          children.push(item)
        }
      }
    } else if (isNode(value)) {
      children.push(value)
    }
  }
  return children
}

export const getStaticString = (node: ESTree.Node | null | undefined): string | undefined => {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value
  }
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0]?.value.cooked ?? undefined
  }
  return undefined
}

// Returns the static text parts of a string or template literal, or undefined for other nodes.
export const getStringParts = (node: ESTree.Node | null | undefined): readonly string[] | undefined => {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return [node.value]
  }
  if (node?.type === 'TemplateLiteral') {
    return node.quasis.map((quasi) => quasi.value.cooked ?? quasi.value.raw)
  }
  return undefined
}

export const isLocatorCall = (node: ESTree.CallExpression): boolean => {
  const { callee } = node
  if (callee.type === 'Identifier') {
    return callee.name === 'Locator'
  }
  return (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.property.type === 'Identifier' &&
    (callee.property.name === 'Locator' || callee.property.name === 'locator')
  )
}

export const isCommandExecuteCall = (
  node: ESTree.CallExpression,
  commandId: string,
): node is ESTree.SimpleCallExpression & { callee: ESTree.MemberExpression } => {
  const { callee } = node
  if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier' || callee.property.name !== 'execute') {
    return false
  }
  const { object } = callee
  const isCommand =
    (object.type === 'Identifier' && object.name === 'Command') ||
    (object.type === 'MemberExpression' && !object.computed && object.property.type === 'Identifier' && object.property.name === 'Command')
  return isCommand && getStaticString(node.arguments[0]) === commandId
}
