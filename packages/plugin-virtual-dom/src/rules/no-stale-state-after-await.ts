import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow spreading a captured state parameter after an await in async state handlers',
  },
  messages: {
    noStaleStateAfterAwait:
      '`...{{name}}` after `await` may overwrite state changes made while waiting. Read the latest state after awaiting (e.g. AsyncCommandContext getState/updateState).',
  },
  schema: [
    {
      additionalProperties: false,
      properties: {
        ignoreFunctions: {
          items: { type: 'string' },
          type: 'array',
        },
      },
      type: 'object',
    },
  ],
  type: 'problem',
}

type FunctionNode = (ESTree.ArrowFunctionExpression | ESTree.FunctionDeclaration | ESTree.FunctionExpression) & Rule.NodeParentExtension

interface FunctionInfo {
  readonly awaits: ESTree.Node[]
  readonly node: FunctionNode
}

interface TypeAnnotationNode {
  readonly typeAnnotation?: {
    readonly typeAnnotation: {
      readonly type: string
      readonly typeName?: TypeNameNode
    }
  }
}

interface TypeNameNode {
  readonly name?: string
  readonly right?: TypeNameNode
  readonly type: string
}

const stateParameterNames = new Set(['newState', 'oldState', 'state'])

const defaultIgnoreFunctions = ['loadContent']

// Numbered revisions such as `loadContent2` share the contract of their base function: the caller merges the
// returned state into the latest state, so they are ignored together with it.
const isDigit = (character: string): boolean => {
  return character >= '0' && character <= '9'
}

const getBaseFunctionName = (name: string): string => {
  let end = name.length
  while (end > 0 && isDigit(name[end - 1])) {
    end--
  }
  return name.slice(0, end)
}

const isIgnoredFunctionName = (name: string, ignoreFunctions: ReadonlySet<string>): boolean => {
  return ignoreFunctions.has(name) || ignoreFunctions.has(getBaseFunctionName(name))
}

const getTypeName = (typeName: TypeNameNode | undefined): string | undefined => {
  if (!typeName) {
    return undefined
  }
  if (typeName.type === 'TSQualifiedName') {
    return getTypeName(typeName.right)
  }
  return typeName.name
}

const isStateType = (parameter: ESTree.Identifier): boolean => {
  const { typeAnnotation } = parameter as ESTree.Identifier & TypeAnnotationNode
  if (!typeAnnotation || typeAnnotation.typeAnnotation.type !== 'TSTypeReference') {
    return false
  }
  const name = getTypeName(typeAnnotation.typeAnnotation.typeName)
  return name !== undefined && name.endsWith('State')
}

const getStateParameter = (node: FunctionNode): ESTree.Identifier | undefined => {
  const parameter = node.params.at(0)
  if (parameter?.type !== 'Identifier') {
    return undefined
  }
  if (stateParameterNames.has(parameter.name) || isStateType(parameter)) {
    return parameter
  }
  return undefined
}

const getFunctionName = (node: FunctionNode): string | undefined => {
  if (node.type !== 'ArrowFunctionExpression' && node.id) {
    return node.id.name
  }
  const { parent } = node
  if (parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier') {
    return parent.id.name
  }
  if ((parent.type === 'Property' || parent.type === 'MethodDefinition') && !parent.computed && parent.key.type === 'Identifier') {
    return parent.key.name
  }
  return undefined
}

const getDeclaredNames = (statement: ESTree.Node): string[] => {
  if (statement.type === 'FunctionDeclaration') {
    // `export default function () {}` has no id, although the ESTree type says otherwise.
    const { id } = statement as { readonly id: ESTree.Identifier | null }
    return id ? [id.name] : []
  }
  if (statement.type === 'VariableDeclaration') {
    return statement.declarations
      .map((declarator) => declarator.id)
      .filter((id) => id.type === 'Identifier')
      .map((id) => id.name)
  }
  return []
}

const isTopLevelHelper = (node: FunctionNode): boolean => {
  const { parent } = node
  const declaration = parent.type === 'VariableDeclarator' ? parent.parent : node
  return (declaration as ESTree.Node & Rule.NodeParentExtension).parent.type === 'Program'
}

const getRange = (node: ESTree.Node): [number, number] => {
  return node.range ?? [0, 0]
}

const isObjectSpreadOf = (identifier: ESTree.Identifier): boolean => {
  const { parent } = identifier as ESTree.Identifier & Rule.NodeParentExtension
  return parent.type === 'SpreadElement' && parent.argument === identifier && parent.parent.type === 'ObjectExpression'
}

const getFunctionScopeBlock = (scope: Scope.Scope): ESTree.Node => {
  return scope.variableScope.block
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const [options] = context.options as [{ readonly ignoreFunctions?: readonly string[] }?]
  const ignoreFunctions = new Set(options?.ignoreFunctions ?? defaultIgnoreFunctions)
  const { sourceCode } = context
  const stack: FunctionInfo[] = []
  // Top-level helpers next to an ignored function, such as `loadContentInternal` in a module that defines
  // `loadContent` or `loadContent2`, run as part of that function.
  let ignoreTopLevelHelpers = false

  const recordAwait = (node: ESTree.Node): void => {
    const current = stack.at(-1)
    if (current) {
      current.awaits.push(node)
    }
  }

  const isAfterAwait = (spread: ESTree.Node, awaits: readonly ESTree.Node[]): boolean => {
    const [spreadStart, spreadEnd] = getRange(spread)
    const object = (spread as ESTree.Node & Rule.NodeParentExtension).parent
    const [objectStart, objectEnd] = getRange(object)
    return awaits.some((awaitNode) => {
      const [awaitStart, awaitEnd] = getRange(awaitNode)
      if (spreadStart > awaitEnd) {
        return true
      }
      // `{ ...state, value: await getValue() }` copies state before waiting and uses the copy afterwards.
      return awaitStart > spreadEnd && awaitStart > objectStart && awaitEnd < objectEnd
    })
  }

  const checkFunction = (info: FunctionInfo): void => {
    const { awaits, node } = info
    if (!node.async || awaits.length === 0) {
      return
    }
    const parameter = getStateParameter(node)
    if (!parameter) {
      return
    }
    const name = getFunctionName(node)
    if (name !== undefined && isIgnoredFunctionName(name, ignoreFunctions)) {
      return
    }
    if (ignoreTopLevelHelpers && isTopLevelHelper(node)) {
      return
    }
    const variable = sourceCode.getDeclaredVariables(node).find((declared) => declared.name === parameter.name)
    if (!variable || variable.references.some((reference) => reference.isWrite())) {
      return
    }
    for (const reference of variable.references) {
      const { identifier } = reference
      if (identifier.type !== 'Identifier' || !isObjectSpreadOf(identifier) || getFunctionScopeBlock(reference.from) !== node) {
        continue
      }
      const spread = (identifier as ESTree.Identifier & Rule.NodeParentExtension).parent
      if (!isAfterAwait(spread, awaits)) {
        continue
      }
      context.report({
        data: { name: parameter.name },
        messageId: 'noStaleStateAfterAwait',
        node: spread,
      })
    }
  }

  return {
    ':function'(node: FunctionNode): void {
      stack.push({ awaits: [], node })
    },
    ':function:exit'(): void {
      const info = stack.pop()
      if (info) {
        checkFunction(info)
      }
    },
    AwaitExpression(node: ESTree.AwaitExpression): void {
      recordAwait(node)
    },
    ForOfStatement(node: ESTree.ForOfStatement): void {
      if (node.await) {
        // Each iteration waits before the loop body runs.
        recordAwait(node.right)
      }
    },
    Program(node: ESTree.Program): void {
      ignoreTopLevelHelpers = node.body.some((statement) => {
        const declaration = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement
        if (!declaration) {
          return false
        }
        return getDeclaredNames(declaration).some((name) => isIgnoredFunctionName(name, ignoreFunctions))
      })
    },
  }
}
