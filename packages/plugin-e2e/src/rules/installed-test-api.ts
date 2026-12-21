import type * as ESTree from 'estree'
import ts from 'typescript'
import type { TestApiMethod } from './test-api-methods.ts'

export interface TypeServices {
  readonly esTreeNodeToTSNodeMap?: { readonly get: (node: ESTree.Node) => ts.Node | undefined }
  readonly program?: ts.Program | null
}

export interface CommandExecuteUsage {
  // The `Command` (or `api.Command`) that `execute` is called on.
  readonly command: ESTree.Node
  readonly method: TestApiMethod
  readonly node: ESTree.CallExpression
  readonly resultUsed: boolean
}

// What the types of the test API installed in the linted project say about a method. 'unknown': they say nothing, the generated method table decides.
type Installed = 'missing' | 'offered' | 'unknown'

const isAny = (type: ts.Type): boolean => {
  return (type.flags & ts.TypeFlags.Any) !== 0
}

// The type of the object `Command` is taken from: `api` in `api.Command`, or the destructured object in
// `({ Command }) => {}` and `const { Command } = api`.
const getApiType = (checker: ts.TypeChecker, command: ts.Node): ts.Type | undefined => {
  if (ts.isPropertyAccessExpression(command)) {
    return checker.getTypeAtLocation(command.expression)
  }
  const declaration = checker.getSymbolAtLocation(command)?.valueDeclaration
  if (declaration && ts.isBindingElement(declaration) && ts.isObjectBindingPattern(declaration.parent)) {
    return checker.getTypeAtLocation(declaration.parent)
  }
  return undefined
}

// Whether a call of `signature` can stand in for `call`, which is `Command.execute(commandId, ...args)`: it takes the arguments
// and, when the value of `call` is used, returns what `call` is typed to return.
const acceptsCall = (checker: ts.TypeChecker, signature: ts.Signature, call: ts.CallExpression, resultUsed: boolean): boolean => {
  const parameterTypes: ts.Type[] = []
  let requiredCount = 0
  let hasRest = false
  for (const parameter of signature.getParameters()) {
    const declaration = parameter.valueDeclaration
    const isOptional = declaration !== undefined && ts.isParameter(declaration) && checker.isOptionalParameter(declaration)
    if (declaration !== undefined && ts.isParameter(declaration) && declaration.dotDotDotToken) {
      hasRest = true
      break
    }
    parameterTypes.push(checker.getTypeOfSymbolAtLocation(parameter, call))
    if (!isOptional) {
      requiredCount = parameterTypes.length
    }
  }
  const args = call.arguments.slice(1)
  const spreadIndex = args.findIndex((argument) => ts.isSpreadElement(argument))
  if (spreadIndex === -1) {
    if (args.length < requiredCount || (!hasRest && args.length > parameterTypes.length)) {
      return false
    }
  } else if (!hasRest || spreadIndex < parameterTypes.length) {
    // A spread can only feed the rest parameter.
    return false
  }
  // Type arguments are only inferred when a call is resolved, so the arguments of a generic method are not compared.
  const isGeneric = signature.getTypeParameters() !== undefined
  for (const [index, parameterType] of parameterTypes.entries()) {
    if (!isGeneric && index < args.length && !checker.isTypeAssignableTo(checker.getTypeAtLocation(args[index]), parameterType)) {
      return false
    }
  }
  return !resultUsed || checker.isTypeAssignableTo(checker.getReturnTypeOfSignature(signature), checker.getTypeAtLocation(call))
}

const getInstalled = (checker: ts.TypeChecker, command: ts.Node, call: ts.CallExpression, usage: CommandExecuteUsage): Installed => {
  // An untyped `Command` (dependencies not installed, an untyped test function) says nothing about the installed version.
  if (isAny(checker.getTypeAtLocation(command))) {
    return 'unknown'
  }
  const apiType = getApiType(checker, command)
  if (!apiType || isAny(apiType)) {
    return 'unknown'
  }
  const namespace = apiType.getProperty(usage.method.namespace)
  if (!namespace) {
    return 'missing'
  }
  const namespaceType = checker.getTypeOfSymbolAtLocation(namespace, command)
  if (isAny(namespaceType)) {
    return 'unknown'
  }
  const method = namespaceType.getProperty(usage.method.method)
  if (!method) {
    return 'missing'
  }
  const methodType = checker.getTypeOfSymbolAtLocation(method, command)
  if (isAny(methodType)) {
    return 'unknown'
  }
  return methodType.getCallSignatures().some((signature) => acceptsCall(checker, signature, call, usage.resultUsed)) ? 'offered' : 'missing'
}

// Whether the test API version installed in the linted project is known not to type the method call that would replace `usage.node`.
// Without type information this is never the case.
export const isMissingFromInstalledApi = (services: TypeServices | undefined, usage: CommandExecuteUsage): boolean => {
  const checker = services?.program?.getTypeChecker()
  const command = services?.esTreeNodeToTSNodeMap?.get(usage.command)
  const call = services?.esTreeNodeToTSNodeMap?.get(usage.node)
  if (!checker || !command || !call || !ts.isCallExpression(call)) {
    return false
  }
  return getInstalled(checker, command, call, usage) === 'missing'
}
