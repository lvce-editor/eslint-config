import type { Rule, Scope, SourceCode } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow mutating the incoming line state in tokenizeLine',
  },
  messages: {
    noLineStateAlias:
      '`{{name}}` is `{{text}}` itself, not a copy, so mutating it (`{{mutation}}`) changes the saved state of the previous line. Copy it first, e.g. `[...{{text}}]`.',
    noLineStateMutation:
      'Do not mutate the incoming line state (`{{text}}`): it is the saved state of the previous line and is reused when lines are tokenized again. Return a new value instead.',
  },
  type: 'problem',
}

const tokenizeFunctionName = 'tokenizeLine'

const lineStateParameterName = 'lineState'

// Array methods that change the array in place, and the Set and Map methods that do the same.
const mutatingMethods = new Set([
  'add',
  'clear',
  'copyWithin',
  'delete',
  'fill',
  'pop',
  'push',
  'reverse',
  'set',
  'shift',
  'sort',
  'splice',
  'unshift',
])

type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.FunctionDeclaration | ESTree.FunctionExpression

// `object` is the line state itself, whose properties must not change.
// `value` is a value stored in the line state, which must not be mutated either.
type Kind = 'object' | 'value'

interface Alias {
  // The expression that reads the line state, which is where a copy has to be made.
  readonly init: ESTree.Node
  readonly kind: Kind
  readonly variable: Scope.Variable
}

interface Usage {
  readonly aliases: readonly Alias[]
  readonly mutations: readonly ESTree.Node[]
}

const getParent = (node: ESTree.Node): ESTree.Node => {
  return (node as ESTree.Node & Rule.NodeParentExtension).parent
}

// Expressions that evaluate to (one of) their operands, so the result is still the same object.
const transparentWrapperTypes: ReadonlySet<string> = new Set([
  'ChainExpression',
  'LogicalExpression',
  'TSAsExpression',
  'TSNonNullExpression',
  'TSSatisfiesExpression',
])

const isTransparentWrapper = (parent: ESTree.Node, node: ESTree.Node): boolean => {
  if (transparentWrapperTypes.has(parent.type)) {
    return true
  }
  return parent.type === 'ConditionalExpression' && parent.test !== node
}

const skipWrappers = (node: ESTree.Node): ESTree.Node => {
  let current = node
  while (isTransparentWrapper(getParent(current), current)) {
    current = getParent(current)
  }
  return current
}

const getPropertyName = (node: ESTree.MemberExpression): string => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  if (node.property.type === 'Literal' && typeof node.property.value === 'string') {
    return node.property.value
  }
  return ''
}

const getFunctionName = (node: FunctionNode): string => {
  if (node.type === 'FunctionDeclaration') {
    // `export default function (line, lineState) {}` has no id.
    return (node.id as ESTree.Identifier | null)?.name ?? ''
  }
  const parent = getParent(node)
  if (parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier') {
    return parent.id.name
  }
  return ''
}

const getParameterIdentifier = (parameter: ESTree.Pattern | undefined): ESTree.Identifier | undefined => {
  if (!parameter) {
    return undefined
  }
  if (parameter.type === 'AssignmentPattern') {
    return getParameterIdentifier(parameter.left)
  }
  return parameter.type === 'Identifier' ? parameter : undefined
}

const getLineStateParameter = (node: FunctionNode): ESTree.Identifier | undefined => {
  const parameter = getParameterIdentifier(node.params[1])
  if (!parameter) {
    return undefined
  }
  if (parameter.name === lineStateParameterName || getFunctionName(node) === tokenizeFunctionName) {
    return parameter
  }
  return undefined
}

const findVariable = (sourceCode: SourceCode, identifier: ESTree.Identifier): Scope.Variable | undefined => {
  let scope: Scope.Scope | null = sourceCode.getScope(identifier)
  while (scope) {
    const variable = scope.set.get(identifier.name)
    if (variable) {
      return variable
    }
    scope = scope.upper
  }
  return undefined
}

const getDestructuredAliases = (sourceCode: SourceCode, pattern: ESTree.ObjectPattern): readonly Alias[] => {
  const aliases: Alias[] = []
  for (const property of pattern.properties) {
    if (property.type !== 'Property' || property.value.type !== 'Identifier') {
      continue
    }
    const variable = findVariable(sourceCode, property.value)
    if (variable) {
      aliases.push({ init: property, kind: 'value', variable })
    }
  }
  return aliases
}

const getAliases = (sourceCode: SourceCode, kind: Kind, depth: number, source: ESTree.Node, expression: ESTree.Node): readonly Alias[] => {
  const parent = getParent(expression)
  let target: ESTree.Pattern | undefined
  if (parent.type === 'VariableDeclarator' && parent.init === (expression as ESTree.Expression)) {
    target = parent.id
  } else if (parent.type === 'AssignmentExpression' && parent.operator === '=' && parent.right === expression) {
    target = parent.left
  }
  if (!target) {
    return []
  }
  const aliasKind = kind === 'object' && depth === 0 ? 'object' : 'value'
  if (target.type === 'Identifier') {
    const variable = findVariable(sourceCode, target)
    return variable ? [{ init: source, kind: aliasKind, variable }] : []
  }
  if (aliasKind === 'object' && target.type === 'ObjectPattern') {
    return getDestructuredAliases(sourceCode, target)
  }
  return []
}

const isWrite = (parent: ESTree.Node, node: ESTree.Node): boolean => {
  if (parent.type === 'AssignmentExpression') {
    return parent.left === node
  }
  if (parent.type === 'UpdateExpression') {
    return true
  }
  return parent.type === 'UnaryExpression' && parent.operator === 'delete'
}

const getUsage = (sourceCode: SourceCode, variable: Scope.Variable, kind: Kind): Usage => {
  const aliases: Alias[] = []
  const mutations: ESTree.Node[] = []
  // A line state property can be replaced or deleted, a value stored in it can only be changed through one of its members.
  const minimumCallDepth = kind === 'object' ? 2 : 1
  for (const reference of variable.references) {
    let source: ESTree.Node = reference.identifier as ESTree.Identifier
    let node = skipWrappers(source)
    let depth = 0
    let parent = getParent(node)
    while (parent.type === 'MemberExpression' && parent.object === node) {
      source = parent
      node = skipWrappers(source)
      depth++
      parent = getParent(node)
    }
    if (depth > 0 && isWrite(parent, node)) {
      mutations.push(parent)
      continue
    }
    if (
      depth >= minimumCallDepth &&
      parent.type === 'CallExpression' &&
      parent.callee === node &&
      node.type === 'MemberExpression' &&
      mutatingMethods.has(getPropertyName(node))
    ) {
      mutations.push(parent)
      continue
    }
    aliases.push(...getAliases(sourceCode, kind, depth, source, node))
  }
  return { aliases, mutations }
}

const getMutationTarget = (mutation: ESTree.Node): ESTree.Node => {
  switch (mutation.type) {
    case 'AssignmentExpression':
      return mutation.left
    case 'CallExpression':
      return mutation.callee.type === 'MemberExpression' ? mutation.callee.object : mutation.callee
    case 'UnaryExpression':
    case 'UpdateExpression':
      return mutation.argument
    default:
      return mutation
  }
}

const getMutationText = (sourceCode: SourceCode, mutation: ESTree.Node): string => {
  if (mutation.type === 'CallExpression') {
    return `${sourceCode.getText(mutation.callee)}()`
  }
  return sourceCode.getText(getMutationTarget(mutation))
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context

  const findMutation = (alias: Alias, seen: Set<Scope.Variable>): ESTree.Node | undefined => {
    if (seen.has(alias.variable)) {
      return undefined
    }
    seen.add(alias.variable)
    const usage = getUsage(sourceCode, alias.variable, alias.kind)
    if (usage.mutations.length > 0) {
      return usage.mutations[0]
    }
    for (const nested of usage.aliases) {
      const mutation = findMutation(nested, seen)
      if (mutation) {
        return mutation
      }
    }
    return undefined
  }

  const checkFunction = (node: FunctionNode): void => {
    const parameter = getLineStateParameter(node)
    if (!parameter) {
      return
    }
    const variable = sourceCode.getDeclaredVariables(node).find((item) => item.identifiers.includes(parameter))
    if (!variable) {
      return
    }
    const usage = getUsage(sourceCode, variable, 'object')
    for (const mutation of usage.mutations) {
      context.report({
        data: {
          text: sourceCode.getText(getMutationTarget(mutation)),
        },
        messageId: 'noLineStateMutation',
        node: mutation,
      })
    }
    const seen = new Set<Scope.Variable>([variable])
    for (const alias of usage.aliases) {
      const mutation = findMutation(alias, seen)
      if (!mutation) {
        continue
      }
      const text = alias.init.type === 'Property' ? `${parameter.name}.${sourceCode.getText(alias.init.key)}` : sourceCode.getText(alias.init)
      context.report({
        data: {
          mutation: getMutationText(sourceCode, mutation),
          name: alias.variable.name,
          text,
        },
        messageId: 'noLineStateAlias',
        node: alias.init,
      })
    }
  }

  return {
    ArrowFunctionExpression: checkFunction,
    FunctionDeclaration: checkFunction,
    FunctionExpression: checkFunction,
  }
}
