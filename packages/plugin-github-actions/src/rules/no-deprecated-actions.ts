// cspell:ignore dtolnay erlef
import type { Rule } from 'eslint'
import type { AST } from 'yaml-eslint-parser'
import { getSourceCode } from 'eslint-compat-utils'
import { getActionName } from './yaml.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow archived or deprecated GitHub Actions',
  },
  messages: {
    deprecatedAction: '{{action}} is archived and no longer maintained. Use {{replacement}} instead.',
  },
  schema: [
    {
      additionalProperties: false,
      properties: {
        deprecated: {
          additionalProperties: { type: 'string' },
          type: 'object',
        },
      },
      type: 'object',
    },
  ],
  type: 'problem',
}

// actions/create-release is reported (and auto-fixed) by github-actions/release-action.
const defaultDeprecatedActions: Readonly<Record<string, string>> = {
  'actions-rs/cargo': 'cargo commands in a run step',
  'actions-rs/toolchain': 'dtolnay/rust-toolchain',
  'actions/setup-elixir': 'erlef/setup-beam',
  'actions/setup-haskell': 'haskell-actions/setup',
  'actions/setup-ruby': 'ruby/setup-ruby',
  'actions/upload-release-asset': 'softprops/action-gh-release with files, or gh release upload',
}

export const create = (context: Rule.RuleContext): Record<string, (node: AST.YAMLPair) => void> => {
  const sourceCode = getSourceCode(context)
  if (!sourceCode.parserServices?.isYAML) {
    return {}
  }
  const [options] = context.options as [{ readonly deprecated?: Readonly<Record<string, string>> }?]
  const deprecatedActions = new Map(
    Object.entries({ ...defaultDeprecatedActions, ...options?.deprecated }).map(([name, replacement]) => [name.toLowerCase(), replacement]),
  )

  return {
    YAMLPair(node: AST.YAMLPair): void {
      if (node.key?.type !== 'YAMLScalar' || node.key.value !== 'uses' || node.value?.type !== 'YAMLScalar' || typeof node.value.value !== 'string') {
        return
      }
      const action = getActionName(node.value.value)
      const replacement = deprecatedActions.get(action)
      if (replacement === undefined) {
        return
      }
      context.report({
        data: { action, replacement },
        loc: node.value.loc,
        messageId: 'deprecatedAction',
      })
    },
  }
}
