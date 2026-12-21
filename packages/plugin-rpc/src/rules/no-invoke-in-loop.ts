import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'
import { rpcRegistryMethods } from './rpc-registry-methods.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow awaiting an RPC call in every iteration of a loop',
  },
  messages: {
    noInvokeInLoop:
      'Awaiting {{name}}(...) in a loop sends one RPC round trip per iteration, one after another. Start the calls together with `await Promise.all(items.map(...))` or use a single batch command. If the calls must run in order, disable this rule for the line and say why.',
  },
  schema: [],
  type: 'suggestion',
}

type Loop = ESTree.ForStatement | ESTree.ForInStatement | ESTree.ForOfStatement | ESTree.WhileStatement | ESTree.DoWhileStatement

interface Ranged {
  readonly range?: [number, number]
}

const rpcRegistryModule = '@lvce-editor/rpc-registry'

const invokeNames = new Set(['invoke', 'invokeAndTransfer'])

const functionTypes = new Set(['ArrowFunctionExpression', 'FunctionDeclaration', 'FunctionExpression'])

const loopTypes = new Set(['DoWhileStatement', 'ForInStatement', 'ForOfStatement', 'ForStatement', 'WhileStatement'])

// Wrappers that do not change the value: TypeScript assertions (not part of ESTree).
const wrapperTypes = new Set(['TSAsExpression', 'TSNonNullExpression', 'TSSatisfiesExpression', 'TSTypeAssertion'])

const findVariable = (scope: Scope.Scope | null, name: string): Scope.Variable | undefined => {
  let currentScope = scope
  while (currentScope) {
    const variable = currentScope.set.get(name)
    if (variable) {
      return variable
    }
    currentScope = currentScope.upper
  }
  return undefined
}

const getImportDefinition = (variable: Scope.Variable | undefined): (Scope.Definition & { type: 'ImportBinding' }) | undefined => {
  const definition = variable?.defs[0]
  if (definition?.type !== 'ImportBinding' || definition.parent.source.value !== rpcRegistryModule) {
    return undefined
  }
  return definition
}

const getPropertyName = (node: ESTree.MemberExpression): string | undefined => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  if (node.computed && node.property.type === 'Literal' && typeof node.property.value === 'string') {
    return node.property.value
  }
  return undefined
}

// Compares nodes of the differently typed ESLint and ESTree node unions.
const isSameNode = (a: unknown, b: unknown): boolean => {
  return a === b
}

const isLoop = (node: ESTree.Node): node is Loop => {
  return loopTypes.has(node.type)
}

const isInside = (node: Ranged, container: Ranged): boolean => {
  const [start, end] = node.range as [number, number]
  const [containerStart, containerEnd] = container.range as [number, number]
  return start >= containerStart && end <= containerEnd
}

const unwrap = (node: ESTree.Node): ESTree.Node => {
  let current = node
  while (wrapperTypes.has(current.type)) {
    current = (current as unknown as { readonly expression: ESTree.Node }).expression
  }
  return current
}

// `items.reverse()` or `items.toReversed()`: the order of the iterations was chosen on purpose.
const isReversed = (node: ESTree.Node): boolean => {
  const expression = unwrap(node)
  if (expression.type !== 'CallExpression' || expression.callee.type !== 'MemberExpression') {
    return false
  }
  const propertyName = getPropertyName(expression.callee)
  return propertyName === 'reverse' || propertyName === 'toReversed'
}

const isCountingDown = (node: ESTree.Expression | null | undefined): boolean => {
  if (node?.type === 'UpdateExpression') {
    return node.operator === '--'
  }
  return node?.type === 'AssignmentExpression' && node.operator === '-='
}

// Whether the iterations can be independent of each other, judging by the loop head alone.
const hasIndependentHead = (loop: Loop): boolean => {
  switch (loop.type) {
    case 'ForInStatement':
      return true
    case 'ForOfStatement':
      return !loop.await && !isReversed(loop.right)
    case 'ForStatement':
      return !isCountingDown(loop.update)
    default:
      // `while` and `do...while` loops repeat until a condition changes (polling, retrying, paging), not once per item.
      return false
  }
}

// Whether the head of the loop runs the child only once: the iterable of `for...of` and `for...in` or the init of `for`.
const runsOnce = (loop: Loop, child: ESTree.Node): boolean => {
  switch (loop.type) {
    case 'ForInStatement':
    case 'ForOfStatement':
      return true
    case 'ForStatement':
      return isSameNode(loop.init, child)
    default:
      return false
  }
}

// The innermost loop whose body runs the node once per iteration, without leaving the current function.
const getEnclosingLoop = (node: Rule.Node): Loop | undefined => {
  let current = node
  while (current.type !== 'Program') {
    const { parent } = current
    if (functionTypes.has(parent.type)) {
      return undefined
    }
    if (isLoop(parent)) {
      if (isSameNode(parent.body, current)) {
        return parent
      }
      // The rest of the head runs once per iteration, but it decides whether the loop goes on.
      if (!runsOnce(parent, current)) {
        return undefined
      }
    }
    current = parent
  }
  return undefined
}

// Whether an unlabeled `break` belongs to the loop and not to a nested loop or `switch`.
const breaksLoop = (node: Rule.Node, loop: Loop): boolean => {
  let current = node
  while (current.type !== 'Program') {
    const { parent } = current
    if (isSameNode(parent, loop)) {
      return true
    }
    if (isLoop(parent) || parent.type === 'SwitchStatement') {
      return false
    }
    current = parent
  }
  return false
}

// Whether the statement leaves the loop early: `return`, `throw`, a `break` of the loop or a jump to a label.
const exitsLoop = (node: Rule.Node, loop: Loop): boolean => {
  switch (node.type) {
    case 'BreakStatement':
      return Boolean(node.label) || breaksLoop(node, loop)
    case 'ContinueStatement':
      return Boolean(node.label)
    case 'ReturnStatement':
    case 'ThrowStatement':
      return true
    default:
      return false
  }
}

const isDeclaredOutside = (variable: Scope.Variable | null, loop: Loop): boolean => {
  if (!variable || variable.defs.length === 0) {
    return true
  }
  return variable.defs.some((definition) => !isInside(definition.name, loop))
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context
  const reportedLoops = new WeakSet<ESTree.Node>()
  const sequentialLoops = new WeakMap<ESTree.Node, boolean>()

  // Method names of the typed wrappers of an rpc-registry export, for example `readFile` of `RendererWorker`.
  const registryMethodNames = new Map<string, ReadonlySet<string>>()

  const isRegistryMethod = (moduleName: string | undefined, methodName: string): boolean => {
    if (moduleName === undefined || !Object.hasOwn(rpcRegistryMethods, moduleName)) {
      return false
    }
    let names = registryMethodNames.get(moduleName)
    if (!names) {
      names = new Set(Object.values(rpcRegistryMethods[moduleName]).map((registryMethod) => registryMethod.method))
      registryMethodNames.set(moduleName, names)
    }
    return names.has(methodName)
  }

  // Returns the registry module name (for example RendererWorker) when the object is that rpc-registry export.
  const getRegistryModuleName = (object: ESTree.Node, node: ESTree.Node): string | undefined => {
    const scope = sourceCode.getScope(node)
    if (object.type === 'Identifier') {
      const definition = getImportDefinition(findVariable(scope, object.name))
      if (definition?.node.type !== 'ImportSpecifier') {
        return undefined
      }
      const { imported } = definition.node
      return imported.type === 'Identifier' ? imported.name : String(imported.value)
    }
    if (object.type === 'MemberExpression' && object.object.type === 'Identifier') {
      const definition = getImportDefinition(findVariable(scope, object.object.name))
      return definition?.node.type === 'ImportNamespaceSpecifier' ? getPropertyName(object) : undefined
    }
    return undefined
  }

  // Returns a display name when the call is an RPC call: `invoke(...)`, `X.invoke(...)` or a typed rpc-registry method.
  const getRpcCallName = (node: ESTree.Node): string | undefined => {
    if (node.type !== 'CallExpression') {
      return undefined
    }
    const { callee } = node
    if (callee.type === 'Identifier') {
      if (!invokeNames.has(callee.name)) {
        return undefined
      }
      // A callback that happens to be named `invoke` is not known to be an RPC call.
      const variable = findVariable(sourceCode.getScope(node), callee.name)
      return variable?.defs.some((definition) => definition.type === 'Parameter') ? undefined : callee.name
    }
    if (callee.type !== 'MemberExpression') {
      return undefined
    }
    const propertyName = getPropertyName(callee)
    if (propertyName === undefined) {
      return undefined
    }
    if (invokeNames.has(propertyName) || isRegistryMethod(getRegistryModuleName(callee.object, node), propertyName)) {
      return sourceCode.getText(callee)
    }
    return undefined
  }

  const getChildNodes = (node: Rule.Node): readonly Rule.Node[] => {
    const keys = sourceCode.visitorKeys[node.type] ?? []
    const children = keys.flatMap((key) => (node as unknown as Record<string, unknown>)[key])
    return children.filter(Boolean) as Rule.Node[]
  }

  const hasEarlyExit = (loop: Loop): boolean => {
    const visit = (node: Rule.Node): boolean => {
      if (functionTypes.has(node.type)) {
        return false
      }
      return exitsLoop(node, loop) || getChildNodes(node).some(visit)
    }
    return visit(loop.body as Rule.Node)
  }

  // `for (let i = 0; i < 3; i++) { await invoke('Command.id') }` repeats the same call: the loop variable is not used.
  const isRepetition = (loop: Loop): boolean => {
    if (loop.type === 'WhileStatement' || loop.type === 'DoWhileStatement') {
      return false
    }
    const head = loop.type === 'ForStatement' ? loop.init : loop.left
    const variables = head ? sourceCode.getDeclaredVariables(head) : []
    if (variables.length === 0) {
      return false
    }
    return variables.every((variable) => variable.references.every((reference) => !isInside(reference.identifier, loop.body)))
  }

  // Whether an iteration reads a variable that a previous iteration assigned, so the iterations depend on each other.
  const hasLoopCarriedVariable = (loop: Loop): boolean => {
    const written = new Set<Scope.Variable | string>()
    const read = new Set<Scope.Variable | string>()
    for (const scope of sourceCode.scopeManager.scopes) {
      for (const reference of scope.references) {
        if (!isInside(reference.identifier, loop) || !isDeclaredOutside(reference.resolved, loop)) {
          continue
        }
        const key = reference.resolved ?? reference.identifier.name
        if (reference.isWrite()) {
          written.add(key)
        }
        if (reference.isRead()) {
          read.add(key)
        }
      }
    }
    return !written.isDisjointFrom(read)
  }

  const isSequentialOnPurpose = (loop: Loop): boolean => {
    let result = sequentialLoops.get(loop)
    if (result === undefined) {
      result = !hasIndependentHead(loop) || hasEarlyExit(loop) || hasLoopCarriedVariable(loop) || isRepetition(loop)
      sequentialLoops.set(loop, result)
    }
    return result
  }

  return {
    AwaitExpression(node: ESTree.AwaitExpression & Rule.NodeParentExtension): void {
      const name = getRpcCallName(unwrap(node.argument))
      if (name === undefined) {
        return
      }
      const loop = getEnclosingLoop(node)
      if (!loop || reportedLoops.has(loop) || isSequentialOnPurpose(loop)) {
        return
      }
      reportedLoops.add(loop)
      context.report({
        data: { name },
        messageId: 'noInvokeInLoop',
        node,
      })
    },
  }
}
