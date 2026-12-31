import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import type { FunctionNode } from './ast.ts'
import { isFunctionNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require extensions added in E2E tests to be declared with `await using`',
  },
  fixable: 'code',
  messages: {
    awaitUsing:
      'Declare the result of `{{method}}` with `await using`, so the extension is removed when the test ends, for example `await using _extension = await Extension.{{method}}(...)`.',
  },
  type: 'problem',
}

const extensionMethods = new Set(['addNodeExtension', 'addWebExtension'])

const getMethodName = (node: ESTree.CallExpression): string | undefined => {
  const { callee } = node
  if (callee.type !== 'MemberExpression') {
    return undefined
  }
  if (!callee.computed && callee.property.type === 'Identifier') {
    return callee.property.name
  }
  return callee.property.type === 'Literal' && typeof callee.property.value === 'string' ? callee.property.value : undefined
}

const isExtensionCall = (node: ESTree.CallExpression): boolean => {
  const method = getMethodName(node)
  return method !== undefined && extensionMethods.has(method)
}

const getParent = (node: ESTree.Node): ESTree.Node | undefined => (node as Rule.Node).parent ?? undefined

// Returns the function whose body is the block that directly contains `node`, so disposal happens when the test function returns.
const getDirectFunctionBody = (node: ESTree.Node): FunctionNode | undefined => {
  const block = getParent(node)
  if (block?.type !== 'BlockStatement') {
    return undefined
  }
  const owner = getParent(block)
  return isFunctionNode(owner) && owner.body === block ? owner : undefined
}

// Only a unique name is safe for the generated binding, so check the whole file rather than the scope chain.
const createNameGenerator = (text: string): (() => string) => {
  const used = new Set<string>()
  return () => {
    let name = '_extension'
    let suffix = 2
    while (used.has(name) || new RegExp(`(?<![\\w$])${name}(?![\\w$])`).test(text)) {
      name = `_extension${suffix}`
      suffix++
    }
    used.add(name)
    return name
  }
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context
  const generateName = createNameGenerator(sourceCode.text)

  return {
    CallExpression(node: ESTree.CallExpression): void {
      if (!isExtensionCall(node)) {
        return
      }
      const method = getMethodName(node) ?? ''
      const report = (fix?: Rule.ReportFixer): void => {
        context.report({ data: { method }, fix, messageId: 'awaitUsing', node })
      }

      const awaited = getParent(node)
      if (awaited?.type !== 'AwaitExpression' || awaited.argument !== node) {
        // Un-awaited calls are not disposed of, and neither is a `Promise` nested in other expressions.
        report()
        return
      }

      const owner = getParent(awaited)
      if (owner?.type === 'VariableDeclarator' && owner.init === awaited) {
        const declaration = getParent(owner)
        if (declaration?.type !== 'VariableDeclaration' || declaration.kind === 'await using') {
          // Already declared with `await using`.
          return
        }
        // `const` and plain `using` are changed to `await using` only when that keeps the disposal point at the end of the test.
        const canFix =
          declaration.declarations.length === 1 &&
          owner.id.type === 'Identifier' &&
          getDirectFunctionBody(declaration) !== undefined &&
          (declaration.kind === 'const' || declaration.kind === 'using')
        const kindToken = sourceCode.getFirstToken(declaration)
        if (canFix && kindToken) {
          report((fixer) => fixer.replaceText(kindToken, 'await using'))
          return
        }
        report()
        return
      }

      // A bare `await Extension.add...(...)` statement gets a generated binding, but only directly in the test body.
      if (owner?.type === 'ExpressionStatement' && owner.expression === awaited && getDirectFunctionBody(owner) !== undefined) {
        report((fixer) => fixer.insertTextBefore(owner, `await using ${generateName()} = `))
        return
      }

      report()
    },
  }
}
