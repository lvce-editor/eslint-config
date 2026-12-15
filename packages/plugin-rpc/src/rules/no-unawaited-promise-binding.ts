import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'
import ts from 'typescript'

interface TypeServices {
  readonly esTreeNodeToTSNodeMap?: { readonly get: (node: ESTree.Node) => ts.Node | undefined }
  readonly program?: ts.Program
}

type ReferenceKind = 'consuming' | 'neutral' | 'storing'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow storing a Promise in an object, array or property without awaiting it',
  },
  hasSuggestions: true,
  messages: {
    addAwait: 'Add `await`.',
    unawaitedPromiseBinding: '`{{name}}` holds a Promise that is stored without being awaited. Did you forget `await`?',
  },
  schema: [],
  type: 'problem',
}

const promiseMethods = new Set<unknown>(['catch', 'finally', 'then'])

const isSameNode = (candidate: ESTree.Node | null | undefined, node: ESTree.Node): boolean => {
  return candidate === node
}

// Wrappers that pass their operand through as the value of the whole expression.
const isTransparentParent = (node: Rule.Node, parent: Rule.Node): boolean => {
  switch (parent.type) {
    case 'ChainExpression':
      return true
    case 'ConditionalExpression':
      return !isSameNode(parent.test, node)
    case 'LogicalExpression':
      return true
    case 'SequenceExpression':
      return isSameNode(parent.expressions.at(-1), node)
    default:
      // TSAsExpression, TSNonNullExpression, TSSatisfiesExpression, TSTypeAssertion
      return (parent.type as string).startsWith('TS') && (parent as unknown as { expression?: unknown }).expression === node
  }
}

const getOutermostExpression = (node: Rule.Node): Rule.Node => {
  let current = node
  while (current.parent && isTransparentParent(current, current.parent)) {
    current = current.parent
  }
  return current
}

const getMemberPropertyName = (node: ESTree.MemberExpression): unknown => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  if (node.property.type === 'Literal') {
    return node.property.value
  }
  return undefined
}

const isCallArgument = (node: Rule.Node, parent: Rule.Node): boolean => {
  return (parent.type === 'CallExpression' || parent.type === 'NewExpression') && !isSameNode(parent.callee, node)
}

// `Promise.all([a, [b]])`: arrays that are (transitively) passed to a call.
const isArrayPassedToCall = (array: Rule.Node): boolean => {
  let current = getOutermostExpression(array)
  while (current.parent) {
    const { parent } = current
    if (isCallArgument(current, parent)) {
      return true
    }
    if (parent.type === 'SpreadElement' && parent.parent.type === 'ArrayExpression') {
      current = getOutermostExpression(parent.parent)
      continue
    }
    if (parent.type !== 'ArrayExpression') {
      return false
    }
    current = getOutermostExpression(parent)
  }
  return false
}

const classifyReference = (identifier: Rule.Node): { readonly kind: ReferenceKind; readonly node: Rule.Node } => {
  const node = getOutermostExpression(identifier)
  const { parent } = node
  if (!parent) {
    return { kind: 'neutral', node }
  }
  switch (parent.type) {
    case 'ArrayExpression':
      return { kind: isArrayPassedToCall(parent) ? 'consuming' : 'storing', node }
    case 'ArrowFunctionExpression':
      return { kind: isSameNode(parent.body, node) ? 'consuming' : 'neutral', node }
    case 'AssignmentExpression':
      if (!isSameNode(parent.right, node)) {
        return { kind: 'neutral', node }
      }
      return { kind: parent.left.type === 'MemberExpression' ? 'storing' : 'consuming', node }
    case 'AwaitExpression':
    case 'ReturnStatement':
    case 'YieldExpression':
      return { kind: 'consuming', node }
    case 'CallExpression':
    case 'NewExpression':
      return { kind: isCallArgument(node, parent) ? 'consuming' : 'neutral', node }
    case 'MemberExpression':
      return { kind: isSameNode(parent.object, node) && promiseMethods.has(getMemberPropertyName(parent)) ? 'consuming' : 'neutral', node }
    case 'Property':
      return { kind: isSameNode(parent.value, node) && parent.parent.type === 'ObjectExpression' ? 'storing' : 'neutral', node }
    case 'SpreadElement':
      return { kind: 'storing', node }
    case 'UnaryExpression':
      return { kind: parent.operator === 'void' ? 'consuming' : 'neutral', node }
    case 'VariableDeclarator':
      return { kind: isSameNode(parent.init, node) ? 'consuming' : 'neutral', node }
    default:
      return { kind: 'neutral', node }
  }
}

const isAnyOrUnknown = (type: ts.Type): boolean => {
  return (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) !== 0
}

const isThenableMember = (checker: ts.TypeChecker, type: ts.Type, node: ts.Node): boolean => {
  if (isAnyOrUnknown(type)) {
    return false
  }
  const then = type.getProperty('then')
  if (!then) {
    return false
  }
  return checker.getTypeOfSymbolAtLocation(then, node).getCallSignatures().length > 0
}

const isThenable = (checker: ts.TypeChecker, type: ts.Type, node: ts.Node): boolean => {
  const types = type.isUnion() ? type.types : [type]
  return types.some((member) => isThenableMember(checker, member, node))
}

// A property typed as `Promise<T>` (or generic `T`) is meant to hold the promise.
const acceptsThenable = (checker: ts.TypeChecker, type: ts.Type | undefined, node: ts.Node): boolean => {
  if (!type || isAnyOrUnknown(type)) {
    return false
  }
  const types = type.isUnion() || type.isIntersection() ? type.types : [type]
  return types.some((member) => (member.flags & ts.TypeFlags.TypeParameter) !== 0 || isThenableMember(checker, member, node))
}

// RPC `invoke` calls always return a promise, even when the RPC itself is typed as `any`.
const rpcInvokeMethods = new Set<unknown>(['invoke', 'invokeAndTransfer'])

const isRpcInvokeCall = (node: ESTree.Expression): boolean => {
  if (node.type !== 'CallExpression') {
    return false
  }
  const { callee } = node
  if (callee.type === 'Identifier') {
    return rpcInvokeMethods.has(callee.name)
  }
  return callee.type === 'MemberExpression' && rpcInvokeMethods.has(getMemberPropertyName(callee))
}

const getEnclosingFunction = (node: Rule.Node): Rule.Node | undefined => {
  let current = node.parent
  while (current) {
    if (current.type === 'ArrowFunctionExpression' || current.type === 'FunctionDeclaration' || current.type === 'FunctionExpression') {
      return current
    }
    current = current.parent
  }
  return undefined
}

const isAsyncFunction = (node: Rule.Node | undefined): boolean => {
  if (node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionDeclaration' || node?.type === 'FunctionExpression') {
    return node.async === true
  }
  return false
}

const needsParentheses = (node: ESTree.Expression): boolean => {
  switch (node.type) {
    case 'ArrayExpression':
    case 'AwaitExpression':
    case 'CallExpression':
    case 'Identifier':
    case 'ImportExpression':
    case 'Literal':
    case 'MemberExpression':
    case 'NewExpression':
    case 'ObjectExpression':
    case 'TaggedTemplateExpression':
    case 'TemplateLiteral':
    case 'ThisExpression':
    case 'UnaryExpression':
      return false
    default:
      return true
  }
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const services: TypeServices | undefined = context.sourceCode.parserServices
  const program = services?.program
  const nodeMap = services?.esTreeNodeToTSNodeMap
  if (!program || !nodeMap) {
    // Plain JavaScript files are linted without type information.
    return {}
  }
  const checker = program.getTypeChecker()

  const isIntentionalStore = (node: Rule.Node): boolean => {
    const tsNode = nodeMap.get(node)
    if (!tsNode || !ts.isExpression(tsNode)) {
      return false
    }
    return acceptsThenable(checker, checker.getContextualType(tsNode), tsNode)
  }

  const getStoringReferences = (variable: Scope.Variable): readonly Rule.Node[] | undefined => {
    const storing: Rule.Node[] = []
    for (const reference of variable.references) {
      if (reference.init || !reference.isRead()) {
        continue
      }
      const { kind, node } = classifyReference(reference.identifier as Rule.Node)
      if (kind === 'consuming') {
        return undefined
      }
      if (kind === 'storing') {
        storing.push(node)
      }
    }
    return storing
  }

  return {
    VariableDeclarator(declarator: ESTree.VariableDeclarator & Rule.Node): void {
      const { id, init } = declarator
      if (!init || id.type !== 'Identifier' || init.type === 'AwaitExpression') {
        return
      }
      const variable = context.sourceCode.getDeclaredVariables(declarator).find((declared) => declared.name === id.name)
      if (!variable) {
        return
      }
      // Cheap syntactic checks first, so the type checker only runs for candidates.
      const storing = getStoringReferences(variable)
      if (!storing || storing.length === 0) {
        return
      }
      const tsId = nodeMap.get(id)
      if (!tsId) {
        return
      }
      const type = checker.getTypeAtLocation(tsId)
      const isPromise = (type.flags & ts.TypeFlags.Any) === 0 ? isThenable(checker, type, tsId) : isRpcInvokeCall(init)
      if (!isPromise || storing.every(isIntentionalStore)) {
        return
      }
      const suggest: Rule.SuggestionReportDescriptor[] = []
      if (isAsyncFunction(getEnclosingFunction(declarator))) {
        suggest.push({
          fix: (fixer) =>
            needsParentheses(init)
              ? [fixer.insertTextBefore(init, 'await ('), fixer.insertTextAfter(init, ')')]
              : fixer.insertTextBefore(init, 'await '),
          messageId: 'addAwait',
        })
      }
      context.report({
        data: { name: id.name },
        messageId: 'unawaitedPromiseBinding',
        node: id,
        suggest,
      })
    },
  }
}
