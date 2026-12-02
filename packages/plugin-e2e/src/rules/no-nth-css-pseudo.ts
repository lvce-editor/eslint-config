import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import { getStringParts, isLocatorCall } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow positional :nth-* CSS pseudo-classes in E2E locators',
  },
  messages: {
    noNthCssPseudo: 'Do not use :nth-child/:nth-of-type in selectors. Use .nth(index) assigned to a descriptive variable instead.',
  },
  type: 'suggestion',
}

const nthPseudoPattern = /:nth-(?:last-)?(?:child|of-type)\(/

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    CallExpression(node: ESTree.CallExpression): void {
      if (!isLocatorCall(node)) {
        return
      }
      const [selector] = node.arguments
      const parts = getStringParts(selector)
      if (!parts || parts.every((part) => !nthPseudoPattern.test(part))) {
        return
      }
      context.report({
        messageId: 'noNthCssPseudo',
        node: selector,
      })
    },
  }
}
