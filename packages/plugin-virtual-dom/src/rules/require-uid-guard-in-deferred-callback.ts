import type { Rule, Scope, SourceCode } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require deferred callbacks to check that the view still exists before using a captured uid',
  },
  messages: {
    requireUidGuard:
      'Deferred callback uses `{{name}}` without checking that the view still exists. Guard with e.g. `if (!get({{name}})) return` before using it.',
  },
  type: 'problem',
}

type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.FunctionExpression

const timerFunctions = new Set(['queueMicrotask', 'requestAnimationFrame', 'requestIdleCallback', 'setInterval', 'setTimeout'])

const globalObjects = new Set(['globalThis', 'self', 'window'])

const promiseMethods = new Set(['catch', 'finally', 'then'])

const guardNamePattern = /generation|token|version|disposed|cancel|aborted|stale|isActive|isAlive|isCurrent/i

// Removing bookkeeping such as `timeouts.delete(uid)` is safe after the view is gone.
const cleanupMethods = new Set(['clear', 'delete'])

const isFunctionNode = (node: ESTree.Node): node is FunctionNode => {
  return node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression'
}

const isUidName = (name: string): boolean => {
  return name === 'uid' || name.endsWith('Uid')
}

const getPropertyName = (node: ESTree.MemberExpression): string => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  return ''
}

const isTimerCallee = (callee: ESTree.Node): boolean => {
  if (callee.type === 'Identifier') {
    return timerFunctions.has(callee.name)
  }
  return (
    callee.type === 'MemberExpression' &&
    callee.object.type === 'Identifier' &&
    globalObjects.has(callee.object.name) &&
    timerFunctions.has(getPropertyName(callee))
  )
}

const isDeferredCallback = (node: ESTree.Node): node is FunctionNode => {
  if (!isFunctionNode(node)) {
    return false
  }
  const { parent }: { parent: ESTree.Node | null } = node as Rule.Node
  if (parent?.type !== 'CallExpression' || !parent.arguments.includes(node)) {
    return false
  }
  const { arguments: args, callee } = parent
  if (isTimerCallee(callee)) {
    return args[0] === node
  }
  return callee.type === 'MemberExpression' && promiseMethods.has(getPropertyName(callee))
}

const getChildNodes = (node: ESTree.Node, visitorKeys: SourceCode.VisitorKeys): readonly ESTree.Node[] => {
  const children: ESTree.Node[] = []
  const record = node as unknown as Record<string, unknown>
  const keys = visitorKeys[node.type] ?? []
  for (const key of keys) {
    const value = record[key]
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item === 'object' && 'type' in item) {
          children.push(item as ESTree.Node)
        }
      }
    } else if (value && typeof value === 'object' && 'type' in value) {
      children.push(value as ESTree.Node)
    }
  }
  return children
}

const walk = (node: ESTree.Node, visitorKeys: SourceCode.VisitorKeys, visit: (node: ESTree.Node) => boolean): void => {
  if (!visit(node)) {
    return
  }
  for (const child of getChildNodes(node, visitorKeys)) {
    walk(child, visitorKeys, visit)
  }
}

const collectPatternNames = (pattern: ESTree.Node, visitorKeys: SourceCode.VisitorKeys, names: Set<string>): void => {
  walk(pattern, visitorKeys, (node) => {
    if (node.type === 'Identifier') {
      names.add(node.name)
      return false
    }
    if (node.type === 'Property') {
      collectPatternNames(node.value, visitorKeys, names)
      return false
    }
    if (node.type === 'AssignmentPattern') {
      collectPatternNames(node.left, visitorKeys, names)
      return false
    }
    // Skip type annotations and computed keys
    return node.type === 'ObjectPattern' || node.type === 'ArrayPattern' || node.type === 'RestElement'
  })
}

const getDeclaredNames = (callback: FunctionNode, visitorKeys: SourceCode.VisitorKeys): Set<string> => {
  const names = new Set<string>()
  walk(callback, visitorKeys, (node) => {
    if (isFunctionNode(node) || node.type === 'FunctionDeclaration') {
      if (node.type === 'FunctionDeclaration') {
        // `id` is null for `export default function () {}`.
        const { id } = node as { readonly id: ESTree.Identifier | null }
        if (id) {
          names.add(id.name)
        }
      }
      for (const param of node.params) {
        collectPatternNames(param, visitorKeys, names)
      }
    } else if (node.type === 'VariableDeclarator') {
      collectPatternNames(node.id, visitorKeys, names)
    } else if (node.type === 'CatchClause' && node.param) {
      collectPatternNames(node.param, visitorKeys, names)
    } else if (node.type === 'ClassDeclaration') {
      // `id` is null for `export default class {}`.
      const { id } = node as { readonly id: ESTree.Identifier | null }
      if (id) {
        names.add(id.name)
      }
    }
    return true
  })
  return names
}

const getRootIdentifier = (node: ESTree.Node): ESTree.Identifier | undefined => {
  let current = node
  while (current.type === 'MemberExpression') {
    current = current.object
  }
  if (current.type === 'Identifier') {
    return current
  }
  return undefined
}

interface UidUse {
  readonly name: string
  readonly node: ESTree.Node
}

interface ScanContext {
  readonly checkedFunctions: Map<ESTree.Node, boolean>
  readonly context: Rule.RuleContext
  // Returns the display name when the node is the tracked uid, otherwise an empty string.
  readonly getUidName: (node: ESTree.Node) => string
}

const getCapturedUidName = (node: ESTree.Node, declaredNames: ReadonlySet<string>): string => {
  if (node.type === 'Identifier') {
    if (isUidName(node.name) && !declaredNames.has(node.name)) {
      return node.name
    }
    return ''
  }
  if (node.type === 'MemberExpression' && getPropertyName(node) === 'uid') {
    const root = getRootIdentifier(node.object)
    if (root && !declaredNames.has(root.name)) {
      return `${root.name}.uid`
    }
  }
  return ''
}

const isCleanupCall = (node: ESTree.CallExpression | ESTree.NewExpression): boolean => {
  return node.callee.type === 'MemberExpression' && cleanupMethods.has(getPropertyName(node.callee))
}

const findFunctionDefinition = (
  context: Rule.RuleContext,
  node: ESTree.Node,
  name: string,
): FunctionNode | ESTree.FunctionDeclaration | undefined => {
  let scope: Scope.Scope | null = context.sourceCode.getScope(node)
  while (scope) {
    const variable = scope.set.get(name)
    if (variable) {
      if (variable.defs.length === 0) {
        return undefined
      }
      const [definition] = variable.defs
      if (definition.node.type === 'FunctionDeclaration') {
        return definition.node
      }
      if (definition.node.type === 'VariableDeclarator' && definition.node.init && isFunctionNode(definition.node.init)) {
        return definition.node.init
      }
      return undefined
    }
    scope = scope.upper
  }
  return undefined
}

// A call like `update(uid)` is fine when `update` is defined in the same file and checks its
// uid parameter before using it.
const isSelfGuardingCall = (node: ESTree.CallExpression | ESTree.NewExpression, argument: ESTree.Node, scan: ScanContext): boolean => {
  if (node.type !== 'CallExpression' || node.callee.type !== 'Identifier') {
    return false
  }
  const definition = findFunctionDefinition(scan.context, node, node.callee.name)
  if (!definition) {
    return false
  }
  // `argument` comes from `node.arguments`, so the index is never negative.
  const param = definition.params.at(node.arguments.indexOf(argument as ESTree.Expression))
  if (param?.type !== 'Identifier' || definition.body.type !== 'BlockStatement') {
    return false
  }
  const cached = scan.checkedFunctions.get(definition)
  if (cached !== undefined) {
    return cached
  }
  // Assume recursive calls are guarded while the function is being checked.
  scan.checkedFunctions.set(definition, true)
  const paramName = param.name
  const result = scanStatements(definition.body.body, {
    ...scan,
    getUidName: (child) => (child.type === 'Identifier' && child.name === paramName ? paramName : ''),
  }).guarded
  scan.checkedFunctions.set(definition, result)
  return result
}

const findUidUse = (node: ESTree.Node, scan: ScanContext): UidUse | undefined => {
  const { visitorKeys } = scan.context.sourceCode
  let found: UidUse | undefined
  walk(node, visitorKeys, (child) => {
    if (found || isDeferredCallback(child)) {
      return false
    }
    if ((child.type === 'CallExpression' || child.type === 'NewExpression') && !isCleanupCall(child)) {
      for (const argument of child.arguments) {
        const name = scan.getUidName(argument)
        if (name && !isSelfGuardingCall(child, argument, scan)) {
          found = { name, node: argument }
          return false
        }
      }
    }
    return true
  })
  return found
}

const isGuardTest = (test: ESTree.Node, stateNames: ReadonlySet<string>, scan: ScanContext): boolean => {
  let found = false
  walk(test, scan.context.sourceCode.visitorKeys, (node) => {
    if (found) {
      return false
    }
    if (scan.getUidName(node) || (node.type === 'Identifier' && (guardNamePattern.test(node.name) || stateNames.has(node.name)))) {
      found = true
      return false
    }
    return true
  })
  return found
}

const exitsUnconditionally = (node: ESTree.Statement): boolean => {
  if (node.type === 'ReturnStatement' || node.type === 'ThrowStatement') {
    return true
  }
  if (node.type === 'BlockStatement') {
    return node.body.some(exitsUnconditionally)
  }
  return false
}

const getUidStateNames = (statement: ESTree.Statement, scan: ScanContext): readonly string[] => {
  if (statement.type !== 'VariableDeclaration') {
    return []
  }
  const names = new Set<string>()
  for (const declarator of statement.declarations) {
    if (declarator.init && findUidUse(declarator.init, scan)) {
      collectPatternNames(declarator.id, scan.context.sourceCode.visitorKeys, names)
    }
  }
  return [...names]
}

const getNestedStatements = (statement: ESTree.Statement): readonly ESTree.Statement[] | undefined => {
  if (statement.type === 'BlockStatement') {
    return statement.body
  }
  if (statement.type === 'TryStatement') {
    return [...statement.block.body, ...(statement.handler?.body.body ?? []), ...(statement.finalizer?.body ?? [])]
  }
  return undefined
}

interface ScanResult {
  // True when a guard that exits early comes before any uid use.
  readonly guarded: boolean
  // The first unguarded uid use.
  readonly use: UidUse | undefined
}

const guardedResult: ScanResult = { guarded: true, use: undefined }

const useResult = (use: UidUse | undefined): ScanResult => {
  return { guarded: false, use }
}

const scanStatements = (statements: readonly ESTree.Statement[], scan: ScanContext): ScanResult => {
  // Values computed from the uid, such as `const state = get(uid)`, count as guard values once they are checked.
  const stateNames = new Set<string>()
  const pendingStateUses: UidUse[] = []
  for (const statement of statements) {
    if (statement.type === 'IfStatement' && isGuardTest(statement.test, stateNames, scan)) {
      if (exitsUnconditionally(statement.consequent)) {
        return guardedResult
      }
      if (!statement.alternate) {
        // `if (get(uid)) { ... }` only runs its body when the check passes.
        pendingStateUses.length = 0
        continue
      }
    }
    if ((statement.type === 'WhileStatement' || statement.type === 'DoWhileStatement') && isGuardTest(statement.test, stateNames, scan)) {
      pendingStateUses.length = 0
      continue
    }
    const nested = getNestedStatements(statement)
    if (nested) {
      const result = scanStatements(nested, scan)
      if (result.guarded) {
        return result
      }
      if (result.use) {
        return useResult(pendingStateUses.at(0) ?? result.use)
      }
      continue
    }
    const newStateNames = getUidStateNames(statement, scan)
    if (newStateNames.length > 0) {
      for (const name of newStateNames) {
        stateNames.add(name)
      }
      const use = findUidUse(statement, scan)
      if (use) {
        pendingStateUses.push(use)
      }
      continue
    }
    const use = findUidUse(statement, scan)
    if (use) {
      return useResult(pendingStateUses.at(0) ?? use)
    }
  }
  return useResult(pendingStateUses.at(0))
}

const checkCallback = (context: Rule.RuleContext, callback: FunctionNode, checkedFunctions: Map<ESTree.Node, boolean>): void => {
  const declaredNames = getDeclaredNames(callback, context.sourceCode.visitorKeys)
  const scan: ScanContext = {
    checkedFunctions,
    context,
    getUidName: (node) => getCapturedUidName(node, declaredNames),
  }
  const { use } = callback.body.type === 'BlockStatement' ? scanStatements(callback.body.body, scan) : useResult(findUidUse(callback.body, scan))
  if (!use) {
    return
  }
  context.report({
    data: { name: use.name },
    messageId: 'requireUidGuard',
    node: use.node,
  })
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const checkedFunctions = new Map<ESTree.Node, boolean>()
  const check = (node: FunctionNode): void => {
    if (isDeferredCallback(node)) {
      checkCallback(context, node, checkedFunctions)
    }
  }
  return {
    ArrowFunctionExpression: check,
    FunctionExpression: check,
  }
}
