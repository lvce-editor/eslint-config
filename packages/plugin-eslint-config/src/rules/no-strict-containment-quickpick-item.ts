import type { CssNode, Rule as CssRule } from '@eslint/css-tree'
import type { Rule } from 'eslint'

const containsQuickPickItem = (node: CssNode): boolean => {
  if (node.type === 'ClassSelector' && node.name === 'QuickPickItem') {
    return true
  }
  if (!('children' in node) || !node.children) {
    return false
  }
  let found = false
  for (const child of node.children) {
    found ||= containsQuickPickItem(child)
  }
  return found
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow strict containment on quick-pick result rows',
  },
  messages: {
    avoidStrictContainment:
      'Avoid contain: strict on .QuickPickItem rows; it increases quick-pick paint events. Use size/style containment when appropriate.',
  },
  type: 'problem',
}

export const create = (context: Rule.RuleContext): { readonly Rule: (cssRule: CssRule) => void } => {
  const { text } = context.sourceCode
  return {
    Rule(cssRule: CssRule): void {
      if (cssRule.prelude.type !== 'SelectorList') {
        return
      }
      let appliesToQuickPickItem = false
      for (const selector of cssRule.prelude.children) {
        appliesToQuickPickItem ||= containsQuickPickItem(selector)
      }
      if (!appliesToQuickPickItem) {
        return
      }
      for (const declaration of cssRule.block.children) {
        if (declaration.type !== 'Declaration' || declaration.property.toLowerCase() !== 'contain' || !declaration.value.loc) {
          continue
        }
        const value = text
          .slice(declaration.value.loc.start.offset, declaration.value.loc.end.offset)
          .replaceAll(/\/\*[\s\S]*?\*\//gu, '')
          .trim()
        if (/^strict$/iu.test(value)) {
          context.report({
            loc: declaration.loc ?? cssRule.prelude.loc ?? { column: 0, line: 1 },
            messageId: 'avoidStrictContainment',
          })
        }
      }
    },
  }
}
