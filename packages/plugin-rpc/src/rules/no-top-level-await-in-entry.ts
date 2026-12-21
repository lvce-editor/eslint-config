import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow top-level await in worker and extension entry files',
  },
  messages: {
    noTopLevelAwait:
      'Do not use top-level await in an entry file: the module does not finish evaluating until the awaited promise settles. Move the code into an async `main` function and call it.',
  },
  schema: [],
  type: 'suggestion',
}

// `await using` is not part of the estree types yet.
const isAwaitUsingDeclaration = (node: ESTree.VariableDeclaration): boolean => {
  return (node.kind as string) === 'await using'
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  let functionDepth = 0

  const enterFunction = (): void => {
    functionDepth++
  }

  const exitFunction = (): void => {
    functionDepth--
  }

  const reportAtTopLevel = (node: ESTree.Node): void => {
    if (functionDepth === 0) {
      context.report({ messageId: 'noTopLevelAwait', node })
    }
  }

  return {
    ArrowFunctionExpression: enterFunction,
    'ArrowFunctionExpression:exit': exitFunction,
    AwaitExpression: reportAtTopLevel,
    ForOfStatement(node: ESTree.ForOfStatement): void {
      if (node.await) {
        reportAtTopLevel(node)
      }
    },
    FunctionDeclaration: enterFunction,
    'FunctionDeclaration:exit': exitFunction,
    FunctionExpression: enterFunction,
    'FunctionExpression:exit': exitFunction,
    VariableDeclaration(node: ESTree.VariableDeclaration): void {
      if (isAwaitUsingDeclaration(node)) {
        reportAtTopLevel(node)
      }
    },
  }
}
