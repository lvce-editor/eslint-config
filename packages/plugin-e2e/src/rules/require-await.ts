import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'
import type { FunctionNode } from './ast.ts'
import { isFunctionNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require e2e test API calls to be awaited',
  },
  messages: {
    requireAwait: 'Await this e2e test API call. A call that is not awaited races with the rest of the test.',
  },
  schema: [],
  type: 'problem',
}

// Unlike @typescript-eslint/no-floating-promises, this rule needs no type information, so it also
// reports calls whose type cannot be resolved, such as an API object that was not destructured
// from the test parameters or a misspelled method name.

const isExportedTest = (node: FunctionNode, ancestors: readonly ESTree.Node[]): boolean => {
  if (node.type === 'FunctionDeclaration') {
    // `export default function () {}` has no id, although the ESTree type says otherwise.
    const { id } = node as { readonly id: ESTree.Identifier | null }
    return id?.name === 'test' && ancestors.at(-1)?.type === 'ExportNamedDeclaration'
  }
  const declarator = ancestors.at(-1)
  return (
    declarator?.type === 'VariableDeclarator' &&
    declarator.id.type === 'Identifier' &&
    declarator.id.name === 'test' &&
    ancestors.at(-2)?.type === 'VariableDeclaration' &&
    ancestors.at(-3)?.type === 'ExportNamedDeclaration'
  )
}

const getTestFunction = (context: Rule.RuleContext, node: ESTree.Node): FunctionNode | undefined => {
  const ancestors = context.sourceCode.getAncestors(node)
  for (let index = ancestors.length - 1; index >= 0; index--) {
    const ancestor = ancestors[index]
    if (isFunctionNode(ancestor) && isExportedTest(ancestor, ancestors.slice(0, index))) {
      return ancestor
    }
  }
  return undefined
}

const unwrap = (node: ESTree.Node): ESTree.Node => {
  // TypeScript wrappers such as `Editor!.openCompletion()` keep the runtime call unchanged.
  if (node.type === 'ChainExpression' || (node.type as string) === 'TSNonNullExpression') {
    return unwrap((node as ESTree.ChainExpression).expression)
  }
  return node
}

const getRootIdentifier = (node: ESTree.Node): ESTree.Identifier | undefined => {
  const current = unwrap(node)
  if (current.type === 'Identifier') {
    return current
  }
  if (current.type === 'CallExpression') {
    return getRootIdentifier(current.callee)
  }
  if (current.type === 'MemberExpression') {
    return getRootIdentifier(current.object)
  }
  return undefined
}

const getVariable = (context: Rule.RuleContext, node: ESTree.Identifier): Scope.Variable | undefined => {
  let scope: Scope.Scope | null = context.sourceCode.getScope(node)
  while (scope) {
    const variable = scope.set.get(node.name)
    if (variable && variable.defs.length > 0) {
      return variable
    }
    scope = scope.upper
  }
  return undefined
}

// Test API objects are PascalCase (Editor, Command, Locator, ...), except for expect.
const looksLikeTestApi = (name: string): boolean => {
  return name === 'expect' || (/^[A-Z]/.test(name) && !(name in globalThis))
}

const isTestApi = (context: Rule.RuleContext, root: ESTree.Identifier, testFunction: FunctionNode): boolean => {
  const variable = getVariable(context, root)
  if (!variable) {
    return looksLikeTestApi(root.name)
  }
  return variable.defs.some((definition) => definition.type === 'Parameter' && definition.node === testFunction)
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    ExpressionStatement(node: ESTree.ExpressionStatement): void {
      const expression = unwrap(node.expression)
      // Bare calls such as Locator('.Item') or expect(locator) only create objects.
      if (expression.type !== 'CallExpression' || unwrap(expression.callee).type !== 'MemberExpression') {
        return
      }
      const root = getRootIdentifier(expression)
      if (!root) {
        return
      }
      const testFunction = getTestFunction(context, node)
      if (!testFunction || !isTestApi(context, root, testFunction)) {
        return
      }
      context.report({ messageId: 'requireAwait', node: expression })
    },
  }
}
