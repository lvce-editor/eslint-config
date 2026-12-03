import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'

const rpcRegistryModule = '@lvce-editor/rpc-registry'
const isWorkerName = (name: unknown): boolean => {
  return typeof name === 'string' && (/(?:Worker|Process)$/.test(name) || name === 'ExtensionHost' || name === 'ProcessExplorer')
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow destructuring RPC registry workers to preserve tree shaking',
  },
  messages: {
    noRpcRegistryDestructuring: 'Do not destructure RPC registry workers; access their methods directly so they can be tree-shaken.',
  },
  type: 'problem',
}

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

const isImportFromRpcRegistry = (definition: Scope.Definition): definition is Scope.Definition & { type: 'ImportBinding' } => {
  return definition.type === 'ImportBinding' && definition.parent.source.value === rpcRegistryModule
}

const isWorkerImport = (variable: Scope.Variable | undefined): boolean => {
  return (
    variable?.defs.some((definition) => {
      if (!isImportFromRpcRegistry(definition) || definition.node.type !== 'ImportSpecifier') {
        return false
      }
      const { imported } = definition.node
      return isWorkerName(imported.type === 'Identifier' ? imported.name : imported.value)
    }) ?? false
  )
}

const isRpcRegistryNamespaceImport = (variable: Scope.Variable | undefined): boolean => {
  return (
    variable?.defs.some((definition) => {
      return isImportFromRpcRegistry(definition) && definition.node.type === 'ImportNamespaceSpecifier'
    }) ?? false
  )
}

// Wrappers that do not change the value: optional chaining and TypeScript assertions (not part of ESTree).
const wrapperTypes = new Set(['ChainExpression', 'TSAsExpression', 'TSNonNullExpression', 'TSSatisfiesExpression', 'TSTypeAssertion'])

const isNode = (node: unknown): node is ESTree.Node => {
  return typeof node === 'object' && node !== null && 'type' in node && typeof node.type === 'string'
}

const unwrapExpression = (node: unknown): ESTree.Node | undefined => {
  if (!isNode(node)) {
    return undefined
  }
  if (wrapperTypes.has(node.type) && 'expression' in node) {
    return unwrapExpression(node.expression)
  }
  return node
}

const isWorkerProperty = (node: ESTree.MemberExpression): boolean => {
  if (node.computed) {
    return node.property.type === 'Literal' && isWorkerName(node.property.value)
  }
  return node.property.type === 'Identifier' && isWorkerName(node.property.name)
}

const isWorkerExpression = (context: Rule.RuleContext, expression: ESTree.Expression | null | undefined, node: ESTree.Node): boolean => {
  const unwrappedExpression = unwrapExpression(expression)
  const scope = context.sourceCode.getScope(node)
  if (unwrappedExpression?.type === 'Identifier') {
    return isWorkerImport(findVariable(scope, unwrappedExpression.name))
  }
  if (
    unwrappedExpression?.type !== 'MemberExpression' ||
    unwrappedExpression.object.type !== 'Identifier' ||
    !isWorkerProperty(unwrappedExpression)
  ) {
    return false
  }
  return isRpcRegistryNamespaceImport(findVariable(scope, unwrappedExpression.object.name))
}

const reportObjectPattern = (context: Rule.RuleContext, pattern: ESTree.ObjectPattern): void => {
  context.report({
    messageId: 'noRpcRegistryDestructuring',
    node: pattern,
  })
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    AssignmentExpression(node: ESTree.AssignmentExpression): void {
      if (node.left.type === 'ObjectPattern' && isWorkerExpression(context, node.right, node)) {
        reportObjectPattern(context, node.left)
      }
    },
    VariableDeclarator(node: ESTree.VariableDeclarator): void {
      if (node.id.type === 'ObjectPattern' && isWorkerExpression(context, node.init, node)) {
        reportObjectPattern(context, node.id)
      }
    },
  }
}
