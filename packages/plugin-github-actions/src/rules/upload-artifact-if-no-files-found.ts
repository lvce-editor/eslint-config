import type { Rule } from 'eslint'
import type { AST } from 'yaml-eslint-parser'
import { getSourceCode } from 'eslint-compat-utils'
import { getPair, getActionStep } from './yaml.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require actions/upload-artifact steps to fail when no files are found',
  },
  fixable: 'code',
  messages: {
    requireIfNoFilesFoundError:
      'Set if-no-files-found: error on actions/upload-artifact. The default only warns, so a wrong path silently uploads nothing.',
  },
  type: 'problem',
}

export const create = (context: Rule.RuleContext): Record<string, (node: AST.YAMLMapping) => void> => {
  const sourceCode = getSourceCode(context)
  if (!sourceCode.parserServices?.isYAML) {
    return {}
  }

  return {
    YAMLMapping(node: AST.YAMLMapping): void {
      const actionStep = getActionStep(node)
      if (actionStep?.actionName !== 'actions/upload-artifact') {
        return
      }
      const { uses, withMapping } = actionStep
      const valueNode = withMapping ? getPair(withMapping, 'if-no-files-found')?.value : undefined
      if (valueNode?.type === 'YAMLScalar' && valueNode.value === 'error') {
        return
      }
      if (valueNode) {
        context.report({
          fix: (fixer): Rule.Fix => fixer.replaceText(valueNode, 'error'),
          loc: valueNode.loc,
          messageId: 'requireIfNoFilesFoundError',
        })
        return
      }
      const [firstPair] = withMapping?.pairs ?? []
      context.report({
        fix:
          firstPair && withMapping?.style === 'block'
            ? (fixer): Rule.Fix => {
                const indentation = ' '.repeat(firstPair.loc.start.column)
                return fixer.insertTextBeforeRange(firstPair.range, `if-no-files-found: error\n${indentation}`)
              }
            : null,
        loc: uses.loc,
        messageId: 'requireIfNoFilesFoundError',
      })
    },
  }
}
