import type { Rule } from 'eslint'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require .nvmrc to contain only the version, without a v prefix or surrounding whitespace',
  },
  fixable: 'code',
  messages: {
    format: '.nvmrc should contain only "{{expected}}", without a v prefix or extra whitespace',
  },
  schema: [],
  type: 'suggestion',
}

const versionWithOptionalPrefix = /^v?(\d+\.\d+\.\d+)$/

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { parserServices, text } = context.sourceCode
  if (!parserServices?.isNvmrc) {
    return {}
  }

  return {
    Program(node): void {
      const trimmed = text.trim()
      const match = versionWithOptionalPrefix.exec(trimmed)
      if (!match) {
        // Invalid versions are reported by nvmrc/valid-version.
        return
      }
      const [, version] = match
      const expectedText = `${version}${text.endsWith('\n') ? '\n' : ''}`
      if (text === expectedText) {
        return
      }
      context.report({
        data: { expected: version },
        fix: (fixer) => fixer.replaceTextRange([0, text.length], expectedText),
        messageId: 'format',
        node,
      })
    },
  }
}
