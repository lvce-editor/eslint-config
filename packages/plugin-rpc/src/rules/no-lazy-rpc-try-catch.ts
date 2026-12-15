import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'

const rpcModule = '@lvce-editor/rpc'

// LazyTransferMessagePortRpcParent, LazyNodeWorkerRpcParent, LazyWebSocketRpcParent2, ...
const isLazyRpcName = (name: unknown): name is string => {
  return typeof name === 'string' && /^Lazy\w*Rpc/.test(name)
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow try/catch around lazy RPC creation, which cannot fail until the RPC is first used',
  },
  fixable: 'code',
  messages: {
    noLazyRpcTryCatch: '{{name}}.create() only connects when the RPC is first used, so this try/catch cannot catch connection errors. Remove it.',
  },
  schema: [],
  type: 'suggestion',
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

const getRpcImportDefinition = (variable: Scope.Variable | undefined): (Scope.Definition & { type: 'ImportBinding' }) | undefined => {
  const definition = variable?.defs[0]
  if (definition?.type !== 'ImportBinding' || definition.parent.source.value !== rpcModule) {
    return undefined
  }
  return definition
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
  if (node.type === 'AwaitExpression') {
    return unwrapExpression(node.argument)
  }
  if (wrapperTypes.has(node.type) && 'expression' in node) {
    return unwrapExpression(node.expression)
  }
  return node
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

const statementListParents = new Set(['BlockStatement', 'Program', 'StaticBlock', 'SwitchCase'])

// Returns the imported lazy RPC name when the object is a lazy RPC export of @lvce-editor/rpc.
const getLazyRpcName = (object: ESTree.Node, scope: Scope.Scope): string | undefined => {
  if (object.type === 'Identifier') {
    const definition = getRpcImportDefinition(findVariable(scope, object.name))
    if (definition?.node.type !== 'ImportSpecifier') {
      return undefined
    }
    const { imported } = definition.node
    const importedName = imported.type === 'Identifier' ? imported.name : imported.value
    return isLazyRpcName(importedName) ? importedName : undefined
  }
  if (object.type === 'MemberExpression' && object.object.type === 'Identifier') {
    const definition = getRpcImportDefinition(findVariable(scope, object.object.name))
    const propertyName = getPropertyName(object)
    return definition?.node.type === 'ImportNamespaceSpecifier' && isLazyRpcName(propertyName) ? propertyName : undefined
  }
  return undefined
}

// Returns the lazy RPC name when the expression is `[await] LazyXRpc.create(...)`.
const getLazyCreateName = (expression: unknown, scope: Scope.Scope): string | undefined => {
  const node = unwrapExpression(expression)
  if (
    node?.type !== 'CallExpression' ||
    node.optional ||
    node.callee.type !== 'MemberExpression' ||
    node.callee.optional ||
    getPropertyName(node.callee) !== 'create'
  ) {
    return undefined
  }
  return getLazyRpcName(node.callee.object, scope)
}

const isLazyRpcVariable = (expression: unknown, lazyRpcVariables: ReadonlySet<string>): boolean => {
  const node = unwrapExpression(expression)
  return node?.type === 'Identifier' && lazyRpcVariables.has(node.name)
}

// Registry setters such as `ExtensionManagementWorker.set(rpc)` only store the RPC.
const isSetLazyRpc = (expression: ESTree.Expression, lazyRpcVariables: ReadonlySet<string>): boolean => {
  const node = unwrapExpression(expression)
  return (
    node?.type === 'CallExpression' &&
    !node.optional &&
    node.callee.type === 'MemberExpression' &&
    !node.callee.optional &&
    getPropertyName(node.callee) === 'set' &&
    node.arguments.length === 1 &&
    isLazyRpcVariable(node.arguments[0], lazyRpcVariables)
  )
}

// Returns the lazy RPC name when every statement only creates, stores or returns a lazy RPC.
const getOnlyLazyRpcCreationName = (block: ESTree.BlockStatement, scope: Scope.Scope): string | undefined => {
  const lazyRpcVariables = new Set<string>()
  let lazyRpcName: string | undefined
  for (const statement of block.body) {
    if (statement.type === 'VariableDeclaration') {
      for (const declarator of statement.declarations) {
        const name = getLazyCreateName(declarator.init, scope)
        if (name === undefined || declarator.id.type !== 'Identifier') {
          return undefined
        }
        lazyRpcVariables.add(declarator.id.name)
        lazyRpcName ??= name
      }
      continue
    }
    if (statement.type === 'ExpressionStatement') {
      const name = getLazyCreateName(statement.expression, scope)
      if (name !== undefined) {
        lazyRpcName ??= name
        continue
      }
      if (isSetLazyRpc(statement.expression, lazyRpcVariables)) {
        continue
      }
      return undefined
    }
    if (statement.type === 'ReturnStatement') {
      if (!statement.argument || isLazyRpcVariable(statement.argument, lazyRpcVariables)) {
        continue
      }
      const name = getLazyCreateName(statement.argument, scope)
      if (name === undefined) {
        return undefined
      }
      lazyRpcName ??= name
      continue
    }
    return undefined
  }
  return lazyRpcName
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context

  // Unwrapping moves the try block declarations into the surrounding scope, which must not already use those names.
  const hasNameConflict = (node: ESTree.TryStatement): boolean => {
    const scope = sourceCode.getScope(node)
    for (const statement of node.block.body) {
      for (const variable of sourceCode.getDeclaredVariables(statement)) {
        if (scope.set.has(variable.name) || scope.through.some((reference) => reference.identifier.name === variable.name)) {
          return true
        }
      }
    }
    return false
  }

  const getMultilineTemplateLines = (block: ESTree.BlockStatement): Set<number> => {
    const lines = new Set<number>()
    for (const token of sourceCode.getTokens(block)) {
      if (token.type === 'Template') {
        for (let line = token.loc.start.line + 1; line <= token.loc.end.line; line++) {
          lines.add(line)
        }
      }
    }
    return lines
  }

  const getUnwrappedText = (node: ESTree.TryStatement): string | undefined => {
    const { body } = node.block
    const first = body.at(0)
    const last = body.at(-1)
    if (!first?.range || !last?.range || !first.loc || !last.loc || !node.loc) {
      return ''
    }
    const [start] = first.range
    const [, end] = last.range
    const commentOutsideStatements = sourceCode.getCommentsInside(node.block).some((comment) => {
      return !comment.range || comment.range[0] < start || comment.range[1] > end
    })
    if (commentOutsideStatements) {
      return undefined
    }
    const indentation = first.loc.start.column - node.loc.start.column
    const templateLines = getMultilineTemplateLines(node.block)
    const lines = sourceCode.text.slice(start, end).split('\n')
    return lines
      .map((line, index) => {
        const lineNumber = first.loc!.start.line + index
        if (index === 0 || templateLines.has(lineNumber)) {
          return line
        }
        const leadingWhitespace = /^[\t ]*/.exec(line)?.[0].length ?? 0
        return line.slice(Math.min(indentation, leadingWhitespace))
      })
      .join('\n')
  }

  return {
    TryStatement(node: ESTree.TryStatement & Rule.NodeParentExtension): void {
      if (!node.handler) {
        return
      }
      const lazyRpcName = getOnlyLazyRpcCreationName(node.block, sourceCode.getScope(node.block))
      if (lazyRpcName === undefined) {
        return
      }
      const canFix = !node.finalizer && statementListParents.has(node.parent.type) && !hasNameConflict(node)
      const unwrappedText = canFix ? getUnwrappedText(node) : undefined
      context.report({
        data: { name: lazyRpcName },
        fix:
          unwrappedText === undefined
            ? null
            : (fixer): Rule.Fix => {
                return fixer.replaceText(node, unwrappedText)
              },
        loc: sourceCode.getFirstToken(node)?.loc ?? node.loc!,
        messageId: 'noLazyRpcTryCatch',
      })
    },
  }
}
