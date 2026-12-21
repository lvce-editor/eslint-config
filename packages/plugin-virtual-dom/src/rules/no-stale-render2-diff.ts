import type { Rule, SourceCode } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow marking view state as rendered in `render2` while rendering only the diff result passed by the caller',
  },
  messages: {
    noStaleRender2Diff:
      '`{{set}}` marks `{{state}}` as rendered, but only the `{{parameter}}` passed by the caller is rendered. State can change between the `diff2` and `render2` calls, so recompute the diff here, e.g. `[...new Set([...{{parameter}}, ...Diff2.diff2(uid)])]`.',
  },
  type: 'problem',
}

type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.FunctionDeclaration | ESTree.FunctionExpression

const diffNames = new Set(['diff', 'diff2'])

const isFunctionNode = (node: ESTree.Node | null | undefined): node is FunctionNode => {
  return Boolean(node && (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression'))
}

const getChildNodes = (node: ESTree.Node, visitorKeys: SourceCode.VisitorKeys): readonly ESTree.Node[] => {
  const children: ESTree.Node[] = []
  const record = node as unknown as Record<string, unknown>
  const keys = visitorKeys[node.type] ?? []
  for (const key of keys) {
    const value = record[key]
    const values: readonly unknown[] = Array.isArray(value) ? value : [value]
    for (const item of values) {
      if (item && typeof item === 'object' && 'type' in item) {
        children.push(item as ESTree.Node)
      }
    }
  }
  return children
}

const getCalleeName = (callee: ESTree.Node): string => {
  if (callee.type === 'Identifier') {
    return callee.name
  }
  if (callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier') {
    return callee.property.name
  }
  return ''
}

const getLocalFunctions = (program: ESTree.Program): ReadonlyMap<string, FunctionNode> => {
  const functions = new Map<string, FunctionNode>()
  for (const statement of program.body) {
    const declaration = statement.type === 'ExportNamedDeclaration' && statement.declaration ? statement.declaration : statement
    if (declaration.type === 'FunctionDeclaration') {
      functions.set(declaration.id.name, declaration)
      continue
    }
    if (declaration.type !== 'VariableDeclaration') {
      continue
    }
    for (const declarator of declaration.declarations) {
      if (declarator.id.type === 'Identifier' && isFunctionNode(declarator.init)) {
        functions.set(declarator.id.name, declarator.init)
      }
    }
  }
  return functions
}

const isCommitCall = (node: ESTree.Node): node is ESTree.CallExpression => {
  if (
    node.type !== 'CallExpression' ||
    node.arguments.length < 3 ||
    node.callee.type !== 'MemberExpression' ||
    getCalleeName(node.callee) !== 'set'
  ) {
    return false
  }
  const [, oldState, newState] = node.arguments
  return oldState.type === 'Identifier' && newState.type === 'Identifier' && oldState.name === newState.name
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context
  const { visitorKeys } = sourceCode
  const localFunctions = getLocalFunctions(sourceCode.ast)

  const findCommitCall = (node: ESTree.Node): ESTree.CallExpression | undefined => {
    if (isCommitCall(node)) {
      return node
    }
    for (const child of getChildNodes(node, visitorKeys)) {
      const found = findCommitCall(child)
      if (found) {
        return found
      }
    }
    return undefined
  }

  const recomputesDiff = (node: ESTree.Node, seen: Set<FunctionNode>): boolean => {
    if (node.type === 'CallExpression') {
      if (diffNames.has(getCalleeName(node.callee))) {
        return true
      }
      // A helper in the same file, such as `getRenderDiffResult(oldState, newState, diffResult)`, may recompute the diff.
      const helper = node.callee.type === 'Identifier' ? localFunctions.get(node.callee.name) : undefined
      if (helper && !seen.has(helper)) {
        seen.add(helper)
        if (recomputesDiff(helper.body, seen)) {
          return true
        }
      }
    }
    return getChildNodes(node, visitorKeys).some((child) => recomputesDiff(child, seen))
  }

  const check = (node: FunctionNode): void => {
    const parameter = node.params[1] as ESTree.Pattern | undefined
    if (parameter?.type !== 'Identifier') {
      return
    }
    const variable = sourceCode.getDeclaredVariables(node).find((item) => item.name === parameter.name)
    if (!variable || variable.references.length === 0) {
      // The diff result of the caller is ignored, so it cannot be stale.
      return
    }
    const commitCall = findCommitCall(node.body)
    if (!commitCall || recomputesDiff(node.body, new Set([node]))) {
      return
    }
    context.report({
      data: {
        parameter: parameter.name,
        set: sourceCode.getText(commitCall),
        state: sourceCode.getText(commitCall.arguments[2]),
      },
      messageId: 'noStaleRender2Diff',
      node: commitCall,
    })
  }

  return {
    FunctionDeclaration(node: ESTree.FunctionDeclaration): void {
      if (node.id.name === 'render2') {
        check(node)
      }
    },
    VariableDeclarator(node: ESTree.VariableDeclarator): void {
      if (node.id.type === 'Identifier' && node.id.name === 'render2' && isFunctionNode(node.init)) {
        check(node.init)
      }
    },
  }
}
