import type { DocumentNode, StringNode } from '@humanwhocodes/momoa'
import type { Rule, SourceCode } from 'eslint'
import { findMember, isArrayNode, isObjectNode, isStringNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require extension activation events to be sorted',
  },
  fixable: 'code',
  messages: {
    unsortedActivation: 'extension activation events must be sorted',
  },
  type: 'suggestion' as const,
}

// Plain code unit comparison keeps the order independent of the locale.
const compareActivationEvents = (a: StringNode, b: StringNode): number => {
  if (a.value < b.value) {
    return -1
  }
  if (a.value > b.value) {
    return 1
  }
  return 0
}

// Swaps the source text of each position so quotes, whitespace and commas stay in place.
const createFix = (
  elements: readonly StringNode[],
  sorted: readonly StringNode[],
  sourceCode: SourceCode,
): ((fixer: Rule.RuleFixer) => Rule.Fix[]) | undefined => {
  const replacements: { readonly range: [number, number]; readonly text: string }[] = []
  for (let index = 0; index < elements.length; index++) {
    const { range } = elements[index]
    const { range: replacement } = sorted[index]
    if (!range || !replacement) {
      return undefined
    }
    replacements.push({ range, text: sourceCode.text.slice(replacement[0], replacement[1]) })
  }
  return (fixer: Rule.RuleFixer): Rule.Fix[] => replacements.map(({ range, text }) => fixer.replaceTextRange(range, text))
}

export const create = (context: Rule.RuleContext): { readonly Document: (node: DocumentNode) => void } => {
  const { sourceCode } = context
  return {
    Document(node: DocumentNode): void {
      if (!isObjectNode(node.body)) {
        return
      }
      const activation = findMember(node.body, 'activation')
      if (!activation || !isArrayNode(activation.value)) {
        return
      }
      const elements: StringNode[] = []
      for (const element of activation.value.elements) {
        if (!isStringNode(element.value)) {
          return
        }
        elements.push(element.value)
      }
      const sorted = elements.toSorted(compareActivationEvents)
      if (sorted.every((element, index) => element === elements[index])) {
        return
      }
      context.report({
        fix: createFix(elements, sorted, sourceCode),
        loc: activation.name.loc,
        messageId: 'unsortedActivation',
      })
    },
  }
}
