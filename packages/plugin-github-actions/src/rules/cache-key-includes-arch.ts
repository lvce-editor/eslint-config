import type { Rule } from 'eslint'
import type { AST } from 'yaml-eslint-parser'
import { getSourceCode } from 'eslint-compat-utils'
import { getActionStep, getPair, getScalarString } from './yaml.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require node_modules cache keys to include the runner architecture',
  },
  fixable: 'code',
  messages: {
    missingArch:
      'Include {{expression}} in the node_modules cache key. runner.os is the same on x64 and arm runners, so native modules would be restored on the wrong architecture.',
  },
  type: 'problem',
}

const cacheActions = new Set(['actions/cache', 'actions/cache/restore', 'actions/cache/save'])

const runnerOsPattern = /\$\{\{\s*runner\.os\s*\}\}/

const runnerArchPattern = /\$\{\{\s*runner\.arch\s*\}\}/

export const create = (context: Rule.RuleContext): Record<string, (node: AST.YAMLMapping) => void> => {
  const sourceCode = getSourceCode(context)
  if (!sourceCode.parserServices?.isYAML) {
    return {}
  }

  return {
    YAMLMapping(node: AST.YAMLMapping): void {
      const actionStep = getActionStep(node)
      if (!actionStep || !cacheActions.has(actionStep.actionName) || !actionStep.withMapping) {
        return
      }
      const path = getScalarString(getPair(actionStep.withMapping, 'path')?.value)
      const keyNode = getPair(actionStep.withMapping, 'key')?.value
      const key = getScalarString(keyNode)
      if (key === undefined || !keyNode || !path?.includes('node_modules') || runnerArchPattern.test(key)) {
        return
      }
      const keyText = sourceCode.getText(keyNode as never)
      const osMatch = runnerOsPattern.exec(keyText)
      context.report({
        data: { expression: '${{ runner.arch }}' },
        fix: osMatch
          ? (fixer): Rule.Fix => {
              const fixedText = `${keyText.slice(0, osMatch.index + osMatch[0].length)}-\${{ runner.arch }}${keyText.slice(osMatch.index + osMatch[0].length)}`
              return fixer.replaceText(keyNode, fixedText)
            }
          : null,
        loc: keyNode.loc,
        messageId: 'missingArch',
      })
    },
  }
}
