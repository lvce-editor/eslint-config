import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'
import ts from 'typescript'

interface TypeServices {
  readonly esTreeNodeToTSNodeMap?: { readonly get: (node: ESTree.Node) => ts.Node | undefined }
  readonly program?: ts.Program
}

type Kind = 'function' | 'promise' | 'symbol'

interface Finding {
  readonly kind: Kind
  readonly path: readonly string[]
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow RPC arguments that cannot be sent with structured clone or JSON',
  },
  messages: {
    function: '{{subject}} is a function. RPC arguments are sent with structured clone or JSON, which cannot send functions.',
    promise: '{{subject}} is a Promise. RPC arguments are sent with structured clone or JSON, which cannot send Promises. Did you forget `await`?',
    symbol: '{{subject}} is a symbol. RPC arguments are sent with structured clone or JSON, which cannot send symbols.',
  },
  schema: [],
  type: 'problem',
}

const rpcInvokeMethods = new Set<unknown>(['invoke', 'invokeAndTransfer'])

// How many levels of properties and array elements of an argument type are checked.
const maxDepth = 3

const maxSubjectLength = 40

const uncheckedFlags =
  ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Never | ts.TypeFlags.Instantiable | ts.TypeFlags.Intersection | ts.TypeFlags.NonPrimitive

const symbolFlags = ts.TypeFlags.ESSymbol | ts.TypeFlags.UniqueESSymbol

const getMemberPropertyName = (node: ESTree.MemberExpression): unknown => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  if (node.property.type === 'Literal') {
    return node.property.value
  }
  return undefined
}

const getCalleeName = (callee: ESTree.CallExpression['callee']): unknown => {
  if (callee.type === 'Identifier') {
    return callee.name
  }
  return callee.type === 'MemberExpression' ? getMemberPropertyName(callee) : undefined
}

const isStringSyntax = (node: ESTree.Node): boolean => {
  return node.type === 'TemplateLiteral' || (node.type === 'Literal' && typeof node.value === 'string')
}

const isSameNode = (candidate: ESTree.Node | null | undefined, node: ESTree.Node): boolean => {
  return candidate === node
}

const isPropertyValueInObjectLiteral = (node: Rule.Node): boolean => {
  const { parent } = node as { readonly parent: Rule.Node | null }
  return parent?.type === 'Property' && isSameNode(parent.value, node) && parent.parent.type === 'ObjectExpression'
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

const isInitializedVariable = (variable: Scope.Variable): boolean => {
  return variable.defs.length === 1 && variable.defs[0].type === 'Variable' && Boolean(variable.defs[0].node.init)
}

// A local variable that holds a Promise and is only ever stored as an object property is
// reported at its declaration by `rpc/no-unawaited-promise-binding`.
const isReportedAsUnawaitedBinding = (variable: Scope.Variable | undefined): boolean => {
  if (!variable || !isInitializedVariable(variable)) {
    return false
  }
  return variable.references.every((reference) => {
    return reference.init || (reference.isReadOnly() && isPropertyValueInObjectLiteral(reference.identifier as Rule.Node))
  })
}

// Only object literal types (`{ onDone: () => void }`, written or inferred) are looked into. A class
// instance keeps its methods on the prototype, which is not sent, and a value typed as an interface
// can be such an instance.
const isClassOrInterfaceOrOutsideProject = (program: ts.Program, symbol: ts.Symbol | undefined): boolean => {
  if (!symbol) {
    return false
  }
  if ((symbol.flags & (ts.SymbolFlags.Class | ts.SymbolFlags.Interface)) !== 0) {
    return true
  }
  const declarations = symbol.declarations ?? []
  return declarations.some((declaration) => {
    const sourceFile = declaration.getSourceFile()
    return program.isSourceFileDefaultLibrary(sourceFile) || program.isSourceFileFromExternalLibrary(sourceFile) || sourceFile.isDeclarationFile
  })
}

const formatSubject = (text: string, path: readonly string[]): string => {
  if (text.length > maxSubjectLength || text.includes('\n') || text.includes('{')) {
    return path.length === 0 ? 'This value' : `\`${path.join('').replace(/^\./, '')}\` of this value`
  }
  return `\`${text}${path.join('')}\``
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context
  const services: TypeServices | undefined = sourceCode.parserServices
  const program = services?.program
  const nodeMap = services?.esTreeNodeToTSNodeMap
  if (!program || !nodeMap) {
    // Plain JavaScript files are linted without type information.
    return {}
  }
  const checker = program.getTypeChecker()

  const isThenable = (type: ts.Type, location: ts.Node): boolean => {
    const then = type.getProperty('then')
    return Boolean(then) && checker.getTypeOfSymbolAtLocation(then as ts.Symbol, location).getCallSignatures().length > 0
  }

  const classifyAll = (types: readonly ts.Type[], location: ts.Node, depth: number, seen: Set<ts.Type>): Finding | undefined => {
    let first: Finding | undefined
    for (const type of types) {
      const finding = classify(type, location, depth, seen)
      if (!finding) {
        return undefined
      }
      first ??= finding
    }
    return first
  }

  const classifyProperties = (type: ts.Type, location: ts.Node, depth: number, seen: Set<ts.Type>): Finding | undefined => {
    for (const property of checker.getPropertiesOfType(type)) {
      if ((property.flags & ts.SymbolFlags.Accessor) !== 0) {
        continue
      }
      const finding = classify(checker.getTypeOfSymbolAtLocation(property, location), location, depth - 1, seen)
      if (finding) {
        return { ...finding, path: [`.${property.name}`, ...finding.path] }
      }
    }
    return undefined
  }

  const classifyObject = (type: ts.Type, location: ts.Node, depth: number, seen: Set<ts.Type>): Finding | undefined => {
    if (isThenable(type, location)) {
      return { kind: 'promise', path: [] }
    }
    if (type.getCallSignatures().length > 0 || type.getConstructSignatures().length > 0) {
      return { kind: 'function', path: [] }
    }
    if (depth === 0 || seen.has(type)) {
      return undefined
    }
    seen.add(type)
    if (checker.isArrayType(type) || checker.isTupleType(type)) {
      const elementTypes = checker.getTypeArguments(type as ts.TypeReference)
      // An empty tuple has nothing that could fail to clone.
      const finding = elementTypes.length === 0 ? undefined : classifyAll(elementTypes, location, depth - 1, seen)
      return finding && { ...finding, path: ['[]', ...finding.path] }
    }
    // Types from libraries are not checked either: many of them are cloneable or transferable
    // (Error, Map, Date, Blob, MessagePort, FileSystemHandle, ...).
    if (isClassOrInterfaceOrOutsideProject(program, type.getSymbol()) || isClassOrInterfaceOrOutsideProject(program, type.aliasSymbol)) {
      return undefined
    }
    return classifyProperties(type, location, depth, seen)
  }

  // Returns a finding only when the type can never be sent.
  const classify = (type: ts.Type, location: ts.Node, depth: number, seen: Set<ts.Type>): Finding | undefined => {
    if ((type.flags & uncheckedFlags) !== 0) {
      return undefined
    }
    if (type.isUnion()) {
      return classifyAll(type.types, location, depth, seen)
    }
    if ((type.flags & symbolFlags) !== 0) {
      return { kind: 'symbol', path: [] }
    }
    if ((type.flags & ts.TypeFlags.Object) === 0) {
      return undefined
    }
    return classifyObject(type, location, depth, seen)
  }

  const getType = (node: ESTree.Node): { readonly location: ts.Node; readonly type: ts.Type } | undefined => {
    const location = nodeMap.get(node)
    if (!location) {
      return undefined
    }
    return { location, type: checker.getTypeAtLocation(location) }
  }

  const hasStringType = (node: ESTree.Node): boolean => {
    const typed = node.type === 'SpreadElement' ? undefined : getType(node)
    return typed !== undefined && (typed.type.flags & ts.TypeFlags.StringLike) !== 0
  }

  // `invoke('Method', ...args)` and `invoke(applicationId, 'Method', ...args)`.
  const getPayloadStart = (args: readonly ESTree.Node[]): number => {
    if (isStringSyntax(args[0])) {
      return 1
    }
    if (args.length > 1 && isStringSyntax(args[1]) && args[0].type !== 'SpreadElement') {
      return 2
    }
    return hasStringType(args[0]) ? 1 : -1
  }

  const checkTyped = (node: Rule.Node, isSpread: boolean): void => {
    const typed = getType(node)
    if (!typed) {
      return
    }
    const finding = classify(typed.type, typed.location, maxDepth, new Set())
    // Spreading a function or a Promise copies none of its own behavior: only properties matter.
    if (!finding || (isSpread && finding.path.length === 0)) {
      return
    }
    if (
      finding.kind === 'promise' &&
      finding.path.length === 0 &&
      node.type === 'Identifier' &&
      isPropertyValueInObjectLiteral(node) &&
      isReportedAsUnawaitedBinding(findVariable(sourceCode.getScope(node), node.name))
    ) {
      return
    }
    context.report({
      data: { subject: formatSubject(sourceCode.getText(node), finding.path) },
      messageId: finding.kind,
      node,
    })
  }

  // Object and array literals are walked syntactically, so that the report points at the
  // offending value and not at the whole literal.
  const checkExpression = (node: Rule.Node, depth: number): void => {
    if (depth > 0 && node.type === 'ObjectExpression') {
      for (const property of node.properties) {
        if (property.type === 'SpreadElement') {
          checkTyped(property.argument as Rule.Node, true)
        } else if (property.kind === 'init') {
          checkExpression(property.value as Rule.Node, depth - 1)
        }
      }
      return
    }
    if (depth > 0 && node.type === 'ArrayExpression') {
      for (const element of node.elements) {
        if (element && element.type !== 'SpreadElement') {
          checkExpression(element as Rule.Node, depth - 1)
        }
      }
      return
    }
    checkTyped(node, false)
  }

  return {
    CallExpression(node: ESTree.CallExpression & Rule.Node): void {
      if (!rpcInvokeMethods.has(getCalleeName(node.callee)) || node.arguments.length < 2) {
        return
      }
      const start = getPayloadStart(node.arguments)
      if (start === -1) {
        return
      }
      for (const argument of node.arguments.slice(start)) {
        if (argument.type !== 'SpreadElement') {
          checkExpression(argument as Rule.Node, maxDepth)
        }
      }
    },
  }
}
