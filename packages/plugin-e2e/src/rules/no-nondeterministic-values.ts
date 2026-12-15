import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow clocks and randomness as test input in E2E tests',
  },
  messages: {
    noNondeterministicValues:
      'Avoid `{{call}}` in e2e tests: it makes the test input differ between runs. Use fixed values (FileSystem.getTmpDir() is already unique).',
  },
  type: 'problem',
}

const nondeterministicMethods: Readonly<Record<string, readonly string[]>> = {
  crypto: ['getRandomValues', 'randomUUID'],
  Date: ['now'],
  Math: ['random'],
  performance: ['now'],
}

const timingMethods: Readonly<Record<string, string>> = {
  Date: 'now',
  performance: 'now',
}

const globalObjectNames = new Set(['globalThis', 'self', 'window'])

// Operators that compare two clock readings or measure the time between them.
const timingOperators = new Set(['-', '<', '<=', '>', '>='])

const findVariable = (scope: Scope.Scope, name: string): Scope.Variable | undefined => {
  let current: Scope.Scope | null = scope
  while (current) {
    const variable = current.set.get(name)
    if (variable) {
      return variable
    }
    current = current.upper
  }
  return undefined
}

// `Date`, `globalThis.Date`, `window.crypto`, ... → the global's name, unless a local variable shadows it.
const getGlobalName = (context: Rule.RuleContext, node: ESTree.Node): string | undefined => {
  if (node.type === 'Identifier') {
    const variable = findVariable(context.sourceCode.getScope(node), node.name)
    if (variable && variable.defs.length > 0) {
      return undefined
    }
    return node.name
  }
  if (
    node.type === 'MemberExpression' &&
    !node.computed &&
    node.object.type === 'Identifier' &&
    globalObjectNames.has(node.object.name) &&
    node.property.type === 'Identifier'
  ) {
    return getGlobalName(context, node.object) === undefined ? undefined : node.property.name
  }
  return undefined
}

const getMethodCall = (context: Rule.RuleContext, node: ESTree.CallExpression): readonly [string, string] | undefined => {
  const { callee } = node
  if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier') {
    return undefined
  }
  const objectName = getGlobalName(context, callee.object)
  if (objectName === undefined) {
    return undefined
  }
  return [objectName, callee.property.name]
}

const getNondeterministicCall = (context: Rule.RuleContext, node: ESTree.CallExpression): string | undefined => {
  if (getGlobalName(context, node.callee) === 'Date') {
    return 'Date()'
  }
  const method = getMethodCall(context, node)
  if (!method) {
    return undefined
  }
  const [objectName, methodName] = method
  if (!Object.hasOwn(nondeterministicMethods, objectName) || !nondeterministicMethods[objectName].includes(methodName)) {
    return undefined
  }
  return `${objectName}.${methodName}()`
}

const isTimingCall = (context: Rule.RuleContext, node: ESTree.Node): boolean => {
  if (node.type !== 'CallExpression') {
    return false
  }
  const method = getMethodCall(context, node)
  if (!method) {
    return false
  }
  const [objectName, methodName] = method
  return Object.hasOwn(timingMethods, objectName) && timingMethods[objectName] === methodName
}

// `Date.now()` or `Date.now() + 5000`.
const isTimingExpression = (context: Rule.RuleContext, node: ESTree.Node): boolean => {
  if (isTimingCall(context, node)) {
    return true
  }
  return node.type === 'BinaryExpression' && (node.operator === '+' || node.operator === '-') && isTimingCall(context, node.left)
}

const getOtherOperand = (node: ESTree.Node): ESTree.Node | undefined => {
  const { parent } = node as ESTree.Node & Rule.NodeParentExtension
  if (parent.type !== 'BinaryExpression' || !timingOperators.has(parent.operator)) {
    return undefined
  }
  return parent.left === node ? parent.right : parent.left
}

const getVariable = (context: Rule.RuleContext, node: ESTree.Identifier): Scope.Variable | undefined => {
  return findVariable(context.sourceCode.getScope(node), node.name)
}

// A variable such as `start` or `deadline` whose every write is a clock reading.
const isTimingVariable = (context: Rule.RuleContext, variable: Scope.Variable): boolean => {
  const writes = variable.references.filter((reference) => reference.isWrite())
  return (
    writes.length > 0 &&
    writes.every((reference) => reference.writeExpr !== null && reference.writeExpr !== undefined && isTimingExpression(context, reference.writeExpr))
  )
}

// A variable whose every read is compared with, or subtracted from, a clock reading.
// The read in `deadline ??= Date.now() + 5000` belongs to the write itself.
const isOnlyUsedForTiming = (context: Rule.RuleContext, variable: Scope.Variable): boolean => {
  const reads = variable.references.filter((reference) => reference.isReadOnly())
  return (
    reads.length > 0 &&
    reads.every((reference) => {
      const { identifier } = reference
      if (identifier.type !== 'Identifier') {
        return false
      }
      const other = getOtherOperand(identifier)
      return other !== undefined && isTimingCall(context, other)
    })
  )
}

const getAssignedVariable = (context: Rule.RuleContext, node: ESTree.Expression): Scope.Variable | undefined => {
  const { parent } = node as ESTree.Node & Rule.NodeParentExtension
  if (parent.type === 'VariableDeclarator' && parent.init === node && parent.id.type === 'Identifier') {
    return getVariable(context, parent.id)
  }
  if (
    parent.type === 'AssignmentExpression' &&
    parent.right === node &&
    (parent.operator === '=' || parent.operator === '??=') &&
    parent.left.type === 'Identifier'
  ) {
    return getVariable(context, parent.left)
  }
  return undefined
}

// Clock readings that only measure durations or deadlines do not feed into the test input.
const isTimingUse = (context: Rule.RuleContext, node: ESTree.CallExpression): boolean => {
  const other = getOtherOperand(node)
  if (other) {
    if (isTimingCall(context, other)) {
      return true
    }
    if (other.type === 'Identifier') {
      const variable = getVariable(context, other)
      if (variable && isTimingVariable(context, variable)) {
        return true
      }
    }
  }
  const { parent } = node as ESTree.Node & Rule.NodeParentExtension
  const expression: ESTree.Expression =
    parent.type === 'BinaryExpression' && parent.left === node && isTimingExpression(context, parent) ? parent : node
  const variable = getAssignedVariable(context, expression)
  return variable !== undefined && isOnlyUsedForTiming(context, variable)
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    CallExpression(node: ESTree.CallExpression): void {
      const call = getNondeterministicCall(context, node)
      if (call === undefined) {
        return
      }
      if (isTimingCall(context, node) && isTimingUse(context, node)) {
        return
      }
      context.report({
        data: { call },
        messageId: 'noNondeterministicValues',
        node,
      })
    },
    NewExpression(node: ESTree.NewExpression): void {
      if (node.arguments.length > 0 || getGlobalName(context, node.callee) !== 'Date') {
        return
      }
      context.report({
        data: { call: 'new Date()' },
        messageId: 'noNondeterministicValues',
        node,
      })
    },
  }
}
