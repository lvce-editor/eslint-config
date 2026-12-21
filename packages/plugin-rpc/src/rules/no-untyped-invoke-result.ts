import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'
import ts from 'typescript'

interface TypeServices {
  readonly esTreeNodeToTSNodeMap?: { readonly get: (node: ESTree.Node) => ts.Node | undefined }
  readonly program?: ts.Program
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow variables that are implicitly `any` because they hold the result of an RPC `invoke` call',
  },
  messages: {
    untypedInvokeResult:
      '`{{name}}` is implicitly `any`, because `{{method}}` returns `any`. Add a type annotation, for example `const {{name}}: string = await ...`, or use a typed method.',
    untypedInvokeResultPattern:
      'The destructured result of `{{method}}` is implicitly `any`. Add a type annotation to the pattern or use a typed method.',
  },
  schema: [],
  type: 'suggestion',
}

const rpcInvokeMethods = new Set<unknown>(['invoke', 'invokeAndTransfer'])

const getMemberPropertyName = (node: ESTree.MemberExpression): unknown => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  if (node.property.type === 'Literal') {
    return node.property.value
  }
  return undefined
}

const getInvokeMethodName = (node: ESTree.Node): string | undefined => {
  if (node.type === 'ChainExpression') {
    return getInvokeMethodName(node.expression)
  }
  if (node.type !== 'CallExpression') {
    return undefined
  }
  const { callee } = node
  if (callee.type === 'Identifier') {
    return rpcInvokeMethods.has(callee.name) ? callee.name : undefined
  }
  if (callee.type !== 'MemberExpression') {
    return undefined
  }
  const name = getMemberPropertyName(callee)
  return typeof name === 'string' && rpcInvokeMethods.has(name) ? name : undefined
}

const hasTypeAnnotation = (node: ESTree.Pattern): boolean => {
  return Boolean((node as { typeAnnotation?: unknown }).typeAnnotation)
}

// Unresolved types (for example a missing import) are also `any`, but they are a compile error, not an untyped result.
const isImplicitAny = (type: ts.Type): boolean => {
  return (type.flags & ts.TypeFlags.Any) !== 0 && (type as { intrinsicName?: string }).intrinsicName !== 'error'
}

const isSameNode = (candidate: ESTree.Node, node: ESTree.Node): boolean => {
  return candidate === node
}

// Uses that state a type or do not depend on the type, decided from the syntax alone.
const isSyntacticallyTypedUse = (identifier: Rule.Node): boolean => {
  const { parent } = identifier
  if (!parent) {
    return false
  }
  switch (parent.type as string) {
    case 'CallExpression':
      return !isSameNode((parent as ESTree.CallExpression).callee, identifier) && getInvokeMethodName(parent) !== undefined
    case 'TSAsExpression':
    case 'TSTypeAssertion':
      return true
    case 'UnaryExpression':
      return (parent as ESTree.UnaryExpression).operator === 'typeof'
    default:
      return false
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

  // A use is fine when it gives the value a type or does not depend on its type:
  // - a cast (`result as string`)
  // - a `typeof result` check, and uses that such a check narrowed (`typeof result === 'string' ? result : ''`)
  // - a position that expects a type, for example an argument for a `string` or `unknown` parameter, a property of a
  //   typed object or a `return` in a function with a return type. That is as good as an annotation.
  // - an argument of another `invoke` call: the value is only forwarded to the next RPC call
  const isTypedUse = (identifier: Rule.Node): boolean => {
    if (isSyntacticallyTypedUse(identifier)) {
      return true
    }
    const tsNode = nodeMap.get(identifier)
    if (!tsNode || !ts.isExpression(tsNode)) {
      return false
    }
    if ((checker.getTypeAtLocation(tsNode).flags & ts.TypeFlags.Any) === 0) {
      return true
    }
    const contextualType = checker.getContextualType(tsNode)
    return contextualType !== undefined && (contextualType.flags & ts.TypeFlags.Any) === 0
  }

  const isOnlyUsedTyped = (variable: Scope.Variable | undefined): boolean => {
    if (!variable) {
      return false
    }
    const reads = variable.references.filter((reference) => reference.isRead())
    return reads.every((reference) => isTypedUse(reference.identifier as Rule.Node))
  }

  return {
    VariableDeclarator(declarator: ESTree.VariableDeclarator & Rule.Node): void {
      const { id, init } = declarator
      // A cast (`(await invoke(...)) as string`) is not an `AwaitExpression`: the author already stated the type.
      if (init?.type !== 'AwaitExpression' || hasTypeAnnotation(id)) {
        return
      }
      const method = getInvokeMethodName(init.argument)
      if (!method) {
        return
      }
      const tsInit = nodeMap.get(init)
      if (!tsInit || !isImplicitAny(checker.getTypeAtLocation(tsInit))) {
        return
      }
      if (id.type === 'Identifier') {
        const variable = context.sourceCode.getDeclaredVariables(declarator).find((declared) => declared.name === id.name)
        if (isOnlyUsedTyped(variable)) {
          return
        }
        context.report({
          data: { method, name: id.name },
          messageId: 'untypedInvokeResult',
          node: id,
        })
        return
      }
      context.report({
        data: { method },
        messageId: 'untypedInvokeResultPattern',
        node: id,
      })
    },
  }
}
