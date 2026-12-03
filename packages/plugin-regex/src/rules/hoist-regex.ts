import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

const isFunctionNode = (node: Rule.Node): boolean => {
  return ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type)
}

const isInsideFunction = (node: Rule.Node): boolean => {
  let current: Rule.Node | null = node.parent
  while (current) {
    if (isFunctionNode(current)) {
      return true
    }
    current = current.parent
  }
  return false
}

const isStaticRegexArgument = (node: ESTree.Expression | ESTree.SpreadElement): boolean => {
  if (node.type === 'Literal') {
    return true
  }
  if (node.type === 'TemplateLiteral') {
    return node.expressions.length === 0
  }
  return false
}

const hasOnlyStaticRegexArguments = (node: ESTree.CallExpression | ESTree.NewExpression): boolean => {
  return node.arguments.every(isStaticRegexArgument)
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Enforce hoisting regexes to module scope',
  },
  messages: {
    hoistRegex: 'Regex should be hoisted.',
  },
  type: 'suggestion',
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    CallExpression(node: ESTree.CallExpression & Rule.NodeParentExtension): void {
      if (node.callee.type === 'Identifier' && node.callee.name === 'RegExp' && isInsideFunction(node) && hasOnlyStaticRegexArguments(node)) {
        context.report({
          messageId: 'hoistRegex',
          node,
        })
      }
    },
    Literal(node: ESTree.Literal & Rule.NodeParentExtension): void {
      if ('regex' in node && isInsideFunction(node)) {
        context.report({
          messageId: 'hoistRegex',
          node,
        })
      }
    },
    NewExpression(node: ESTree.NewExpression & Rule.NodeParentExtension): void {
      if (node.callee.type === 'Identifier' && node.callee.name === 'RegExp' && isInsideFunction(node) && hasOnlyStaticRegexArguments(node)) {
        context.report({
          messageId: 'hoistRegex',
          node,
        })
      }
    },
  }
}
