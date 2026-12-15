import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow timers that can outlive the view because they are never cleared',
  },
  messages: {
    discardedInterval: 'Interval handle is discarded, so this interval can never be cleared.',
    storedIntervalNeverCleared: 'Interval handle is stored but this file never calls {{clearName}}; clear the interval when the view is disposed.',
    storedTimerNeverCleared: 'Timer handle is stored but this file never calls {{clearName}}; clear pending timers when the view is disposed.',
    storedTimerOnlyRescheduled:
      'Timer handle is stored in `{{target}}` but this file only calls {{clearName}} to reschedule it; clear pending timers when the view is disposed.',
  },
  type: 'problem',
}

const clearNames: Readonly<Record<string, string>> = {
  requestAnimationFrame: 'cancelAnimationFrame',
  requestIdleCallback: 'cancelIdleCallback',
  setInterval: 'clearInterval',
  setTimeout: 'clearTimeout',
}

const clearFunctionNames = new Set(Object.values(clearNames))

const globalObjectNames = new Set(['globalThis', 'self', 'window'])

const transparentTypes = new Set(['TSAsExpression', 'TSNonNullExpression', 'TSSatisfiesExpression', 'TSTypeAssertion'])

const collectionMethods = new Set(['add', 'push', 'set', 'unshift'])

const loopTypes = new Set(['DoWhileStatement', 'ForInStatement', 'ForOfStatement', 'ForStatement', 'WhileStatement'])

const functionTypes = new Set(['ArrowFunctionExpression', 'FunctionDeclaration', 'FunctionExpression'])

const iterationMethods = new Set(['every', 'filter', 'forEach', 'map', 'some'])

interface TimerCall {
  readonly clearName: string
  readonly node: ESTree.CallExpression
  readonly setName: string
}

interface ClearCall {
  readonly name: string
  readonly node: ESTree.CallExpression
}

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

const isGlobalReference = (context: Rule.RuleContext, node: ESTree.Identifier): boolean => {
  const variable = findVariable(context.sourceCode.getScope(node), node.name)
  return !variable || variable.defs.length === 0
}

const getGlobalCalleeName = (context: Rule.RuleContext, node: ESTree.CallExpression): string | undefined => {
  const { callee } = node
  if (callee.type === 'Identifier') {
    return isGlobalReference(context, callee) ? callee.name : undefined
  }
  if (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.object.type === 'Identifier' &&
    globalObjectNames.has(callee.object.name) &&
    callee.property.type === 'Identifier' &&
    isGlobalReference(context, callee.object)
  ) {
    return callee.property.name
  }
  return undefined
}

const getRawParent = (node: ESTree.Node): ESTree.Node | null => {
  return (node as Rule.Node).parent
}

const getParent = (node: ESTree.Node): ESTree.Node | undefined => {
  let parent = getRawParent(node)
  while (parent && transparentTypes.has(parent.type)) {
    parent = getRawParent(parent)
  }
  return parent ?? undefined
}

const unwrap = (node: ESTree.Node): ESTree.Node => {
  let current = node
  while (transparentTypes.has(current.type)) {
    current = (current as unknown as { expression: ESTree.Node }).expression
  }
  return current
}

const isModuleScope = (scope: Scope.Scope): boolean => {
  return scope.type === 'module' || scope.type === 'global'
}

const getRootIdentifier = (node: ESTree.Node): ESTree.Identifier | undefined => {
  let current = unwrap(node)
  while (current.type === 'MemberExpression') {
    current = unwrap(current.object)
  }
  return current.type === 'Identifier' ? current : undefined
}

const getModuleScopeVariable = (context: Rule.RuleContext, node: ESTree.Node): Scope.Variable | undefined => {
  const root = getRootIdentifier(node)
  if (!root) {
    return undefined
  }
  const variable = findVariable(context.sourceCode.getScope(root), root.name)
  // Imported modules own their storage and may clear the handle themselves.
  if (!variable || variable.defs.length === 0 || !isModuleScope(variable.scope) || variable.defs.some((def) => def.type === 'ImportBinding')) {
    return undefined
  }
  return variable
}

const getLocalVariable = (context: Rule.RuleContext, node: ESTree.Identifier): Scope.Variable | undefined => {
  const variable = findVariable(context.sourceCode.getScope(node), node.name)
  if (!variable || variable.defs.length === 0 || isModuleScope(variable.scope)) {
    return undefined
  }
  return variable
}

const getTargetsOfVariable = (context: Rule.RuleContext, variable: Scope.Variable, seen: Set<Scope.Variable>): readonly string[] => {
  if (seen.has(variable)) {
    return []
  }
  seen.add(variable)
  const targets: string[] = []
  for (const reference of variable.references) {
    if (reference.isRead()) {
      targets.push(...getTargets(context, reference.identifier as ESTree.Identifier, seen))
    }
  }
  return targets
}

const getTargets = (context: Rule.RuleContext, node: ESTree.Node, seen: Set<Scope.Variable>): readonly string[] => {
  const parent = getParent(node)
  if (!parent) {
    return []
  }
  switch (parent.type) {
    case 'AssignmentExpression': {
      if (parent.right !== node && unwrap(parent.right) !== node) {
        return []
      }
      const moduleVariable = getModuleScopeVariable(context, parent.left)
      if (moduleVariable) {
        return [moduleVariable.name]
      }
      if (parent.left.type === 'Identifier') {
        const localVariable = getLocalVariable(context, parent.left)
        if (localVariable) {
          return getTargetsOfVariable(context, localVariable, seen)
        }
      }
      return []
    }
    case 'CallExpression': {
      const { callee } = parent
      if (
        callee.type !== 'MemberExpression' ||
        callee.computed ||
        callee.property.type !== 'Identifier' ||
        !collectionMethods.has(callee.property.name) ||
        parent.arguments.every((argument) => !(argument === node || unwrap(argument) === node))
      ) {
        return []
      }
      const moduleVariable = getModuleScopeVariable(context, callee.object)
      if (!moduleVariable) {
        return []
      }
      return [moduleVariable.name]
    }
    case 'Property': {
      if (parent.value !== node && unwrap(parent.value) !== node) {
        return []
      }
      const objectExpression = getParent(parent)
      if (!objectExpression || objectExpression.type !== 'ObjectExpression') {
        return []
      }
      return getTargets(context, objectExpression, seen)
    }
    case 'VariableDeclarator': {
      if (!parent.init || parent.id.type !== 'Identifier') {
        return []
      }
      const variable = findVariable(context.sourceCode.getScope(parent.id), parent.id.name)
      if (!variable) {
        return []
      }
      if (isModuleScope(variable.scope)) {
        return [variable.name]
      }
      return getTargetsOfVariable(context, variable, seen)
    }
    default:
      return []
  }
}

const isDiscarded = (node: ESTree.CallExpression): boolean => {
  const parent = getParent(node)
  if (!parent) {
    return false
  }
  if (parent.type === 'ExpressionStatement') {
    return true
  }
  return parent.type === 'UnaryExpression' && parent.operator === 'void'
}

const getEnclosingFunction = (node: ESTree.Node): ESTree.Node | undefined => {
  let current = getRawParent(node)
  while (current) {
    if (functionTypes.has(current.type)) {
      return current
    }
    current = getRawParent(current)
  }
  return undefined
}

const isIterationCallback = (node: ESTree.Node): boolean => {
  const parent = getRawParent(node)
  return (
    parent !== null &&
    parent.type === 'CallExpression' &&
    parent.arguments.includes(node as ESTree.Expression) &&
    parent.callee.type === 'MemberExpression' &&
    parent.callee.property.type === 'Identifier' &&
    iterationMethods.has(parent.callee.property.name)
  )
}

const isInLoop = (node: ESTree.Node): boolean => {
  let current = getRawParent(node)
  while (current) {
    if (loopTypes.has(current.type)) {
      return true
    }
    if (functionTypes.has(current.type)) {
      return isIterationCallback(current)
    }
    current = getRawParent(current)
  }
  return false
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const timerCalls: TimerCall[] = []
  const clearCalls: ClearCall[] = []
  return {
    CallExpression(node: ESTree.CallExpression): void {
      const name = getGlobalCalleeName(context, node)
      if (!name) {
        return
      }
      if (Object.hasOwn(clearNames, name)) {
        timerCalls.push({ clearName: clearNames[name], node, setName: name })
      } else if (clearFunctionNames.has(name)) {
        clearCalls.push({ name, node })
      }
    },
    'Program:exit'(): void {
      // A clear call only cancels pending timers on dispose when it is not part of rescheduling:
      // it either runs in a loop or lives in a function that does not schedule the same timer again.
      const schedulingFunctions = new Map<string, Set<ESTree.Node | undefined>>()
      for (const { clearName, node } of timerCalls) {
        const functions = schedulingFunctions.get(clearName) ?? new Set()
        functions.add(getEnclosingFunction(node))
        schedulingFunctions.set(clearName, functions)
      }
      const clearedNames = new Set<string>()
      const disposedNames = new Set<string>()
      for (const { name, node } of clearCalls) {
        clearedNames.add(name)
        const functions = schedulingFunctions.get(name) ?? new Set()
        if (isInLoop(node) || !functions.has(getEnclosingFunction(node))) {
          disposedNames.add(name)
        }
      }
      for (const { clearName, node, setName } of timerCalls) {
        if (setName === 'setInterval') {
          if (isDiscarded(node)) {
            context.report({ messageId: 'discardedInterval', node })
          } else if (!clearedNames.has(clearName)) {
            context.report({ data: { clearName }, messageId: 'storedIntervalNeverCleared', node })
          }
          continue
        }
        const [target] = getTargets(context, node, new Set())
        if (!target) {
          continue
        }
        if (!clearedNames.has(clearName)) {
          context.report({ data: { clearName }, messageId: 'storedTimerNeverCleared', node })
        } else if (!disposedNames.has(clearName)) {
          context.report({ data: { clearName, target }, messageId: 'storedTimerOnlyRescheduled', node })
        }
      }
    },
  }
}
