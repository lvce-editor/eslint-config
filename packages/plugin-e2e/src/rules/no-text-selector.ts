import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import { getStringParts, isLocatorCall } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow text= selectors in E2E locators',
  },
  messages: {
    noTextSelector:
      'Do not use text= selectors; they match any element on the page. Scope the locator with a class or attribute selector, or use { hasText }.',
  },
  type: 'problem',
}

const textSelectorPattern = /(?:^|>>)\s*text=/

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    CallExpression(node: ESTree.CallExpression): void {
      if (!isLocatorCall(node)) {
        return
      }
      const [selector] = node.arguments
      const parts = getStringParts(selector)
      if (!parts || !textSelectorPattern.test(parts.join(''))) {
        return
      }
      context.report({
        messageId: 'noTextSelector',
        node: selector,
      })
    },
  }
}
