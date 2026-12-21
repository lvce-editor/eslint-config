import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import ts from 'typescript'

interface TypeServices {
  readonly esTreeNodeToTSNodeMap?: { readonly get: (node: ESTree.Node) => ts.Node | undefined }
  readonly program?: ts.Program
}

interface WrapperNode {
  readonly expression: ESTree.Expression
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow discarding the new state returned by a state updater function',
  },
  messages: {
    noDiscardedStateResult:
      '`{{name}}` returns a new `{{type}}` instead of changing `{{argument}}`, and the returned state is discarded. Use it, for example `const newState = {{name}}(...)` or `return {{name}}(...)`.',
  },
  schema: [],
  type: 'problem',
}

// Wrappers that do not change the value: optional chaining and TypeScript assertions (not part of ESTree).
const wrapperTypes = new Set(['ChainExpression', 'TSAsExpression', 'TSNonNullExpression', 'TSSatisfiesExpression', 'TSTypeAssertion'])

const stateTypeSuffix = 'State'

// `await refresh(state)`, `void refresh(state)` and `refresh(state)!` all discard the value of the call.
const getDiscardedCall = (expression: ESTree.Expression): ESTree.CallExpression | undefined => {
  let current = expression
  while (true) {
    if (current.type === 'CallExpression') {
      return current
    }
    if (current.type === 'AwaitExpression') {
      current = current.argument
      continue
    }
    if (current.type === 'UnaryExpression' && current.operator === 'void') {
      current = current.argument
      continue
    }
    if (wrapperTypes.has(current.type)) {
      current = (current as unknown as WrapperNode).expression
      continue
    }
    return undefined
  }
}

const getCalleeName = (callee: ESTree.Expression | ESTree.Super): string => {
  if (callee.type === 'Identifier') {
    return callee.name
  }
  if (callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier') {
    const object = getCalleeName(callee.object)
    return object ? `${object}.${callee.property.name}` : callee.property.name
  }
  if (wrapperTypes.has(callee.type)) {
    return getCalleeName((callee as unknown as WrapperNode).expression)
  }
  return ''
}

const getTypeName = (type: ts.Type): string => {
  return type.aliasSymbol?.name ?? type.getSymbol()?.name ?? ''
}

// A view state: an interface or type alias (not a class, array or function) whose name ends in `State`.
const isStateType = (checker: ts.TypeChecker, type: ts.Type): boolean => {
  if (
    (type.flags & ts.TypeFlags.Object) === 0 ||
    type.isClass() ||
    checker.isArrayType(type) ||
    checker.isTupleType(type) ||
    type.getCallSignatures().length > 0
  ) {
    return false
  }
  return getTypeName(type).endsWith(stateTypeSuffix)
}

// `<T>(value: T): T` returns whatever it is given, which says nothing about the function being a state updater.
const isGenericDeclaration = (declaration: ts.SignatureDeclaration): boolean => {
  return declaration.typeParameters !== undefined && declaration.typeParameters.length > 0
}

type Implementation = ts.FunctionLikeDeclaration & { readonly body: ts.ConciseBody }

const hasBody = (declaration: ts.SignatureDeclaration): declaration is Implementation => {
  return ts.isFunctionLike(declaration) && 'body' in declaration && declaration.body !== undefined
}

const unwrapExpression = (expression: ts.Expression): ts.Expression => {
  let current = expression
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAwaitExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isSatisfiesExpression(current)
  ) {
    current = current.expression
  }
  return current
}

const getReturnedExpressions = (body: ts.ConciseBody): readonly (ts.Expression | undefined)[] => {
  if (!ts.isBlock(body)) {
    return [body]
  }
  const expressions: (ts.Expression | undefined)[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isFunctionLike(node)) {
      return
    }
    if (ts.isReturnStatement(node)) {
      expressions.push(node.expression)
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(body)
  return expressions
}

const statesModuleSuffix = 'States'

// `ExplorerStates.set(uid, oldState, newState)`: the function saves the new state itself.
const storesState = (body: ts.ConciseBody): boolean => {
  let found = false
  const visit = (node: ts.Node): void => {
    if (found) {
      return
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'set' &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text.endsWith(statesModuleSuffix)
    ) {
      found = true
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(body)
  return found
}

const maxDepth = 5

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const services: TypeServices | undefined = context.sourceCode.parserServices
  const program = services?.program
  const nodeMap = services?.esTreeNodeToTSNodeMap
  if (!program || !nodeMap) {
    // Plain JavaScript files are linted without type information.
    return {}
  }
  const checker = program.getTypeChecker()

  const getType = (node: ESTree.Node): ts.Type | undefined => {
    const tsNode = nodeMap.get(node)
    return tsNode ? checker.getTypeAtLocation(tsNode) : undefined
  }

  const getSignature = (call: ts.CallExpression): { readonly declaration: Implementation; readonly returnType: ts.Type } | undefined => {
    const signature = checker.getResolvedSignature(call)
    const declaration = signature?.getDeclaration()
    // Without the function body (callbacks, overloads, declaration files) it is unknown what the function does.
    if (!signature || !declaration || isGenericDeclaration(declaration) || !hasBody(declaration)) {
      return undefined
    }
    // `Promise<State>` is unwrapped; `any`, `unknown`, `void` and primitives are not object types.
    const returnType = checker.getAwaitedType(signature.getReturnType())
    return returnType && isStateType(checker, returnType) ? { declaration, returnType } : undefined
  }

  // The function is only called for its side effects when it always returns the state it was given, either directly
  // (`return state`) or through another function that does (`return focus(state)`).
  const returnsParameter = (declaration: Implementation, index: number, depth: number): boolean => {
    const parameter = declaration.parameters.at(index)
    if (!parameter || !ts.isIdentifier(parameter.name) || parameter.dotDotDotToken) {
      return false
    }
    const parameterSymbol = checker.getSymbolAtLocation(parameter.name)
    const isParameter = (expression: ts.Expression): boolean => {
      return ts.isIdentifier(expression) && checker.getSymbolAtLocation(expression) === parameterSymbol
    }
    const returned = getReturnedExpressions(declaration.body)
    return (
      returned.length > 0 &&
      returned.every((expression) => {
        if (!expression) {
          return false
        }
        const value = unwrapExpression(expression)
        if (isParameter(value)) {
          return true
        }
        if (!ts.isCallExpression(value) || depth >= maxDepth) {
          return false
        }
        const argumentIndex = value.arguments.findIndex(isParameter)
        const inner = argumentIndex === -1 ? undefined : getSignature(value)
        return inner !== undefined && returnsParameter(inner.declaration, argumentIndex, depth + 1)
      })
    )
  }

  // `state.merge(other)` may return `state` itself after updating it, which is not a pure state updater.
  const isCalledOnState = (callee: ESTree.Expression | ESTree.Super, stateType: ts.Type): boolean => {
    return callee.type === 'MemberExpression' && getType(callee.object) === stateType
  }

  return {
    ExpressionStatement(statement: ESTree.ExpressionStatement): void {
      const call = getDiscardedCall(statement.expression)
      if (!call) {
        return
      }
      // Cheap syntactic check first, so the type checker only runs for candidates.
      const candidates = call.arguments.filter((argument) => argument.type === 'Identifier')
      if (candidates.length === 0 || call.arguments.some((argument) => argument.type === 'SpreadElement')) {
        return
      }
      const tsCall = nodeMap.get(call)
      if (!tsCall || !ts.isCallExpression(tsCall)) {
        return
      }
      const signature = getSignature(tsCall)
      if (!signature || isCalledOnState(call.callee, signature.returnType)) {
        return
      }
      const { declaration, returnType } = signature
      const argument = candidates.find((candidate) => getType(candidate) === returnType)
      if (!argument) {
        return
      }
      const index = call.arguments.indexOf(argument)
      if (returnsParameter(declaration, index, 0) || storesState(declaration.body)) {
        return
      }
      context.report({
        data: {
          argument: argument.name,
          name: getCalleeName(call.callee) || 'This function',
          type: getTypeName(returnType),
        },
        messageId: 'noDiscardedStateResult',
        node: call,
      })
    },
  }
}
