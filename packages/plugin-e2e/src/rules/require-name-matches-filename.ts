import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import { getStaticString } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require the exported test name to match the file name',
  },
  fixable: 'code',
  messages: {
    nameMismatch: "Test name '{{actual}}' must match the file name '{{expected}}'.",
  },
  type: 'problem',
}

const getExpectedName = (filename: string): string | undefined => {
  if (!filename || filename.startsWith('<')) {
    return undefined
  }
  const base = filename.slice(Math.max(filename.lastIndexOf('/'), filename.lastIndexOf('\\')) + 1)
  const extensionIndex = base.lastIndexOf('.')
  return extensionIndex > 0 ? base.slice(0, extensionIndex) : base
}

const getNameInit = (node: ESTree.ExportNamedDeclaration): ESTree.Expression | undefined => {
  const { declaration } = node
  if (declaration?.type !== 'VariableDeclaration' || declaration.kind !== 'const') {
    return undefined
  }
  for (const declarator of declaration.declarations) {
    if (declarator.id.type === 'Identifier' && declarator.id.name === 'name' && declarator.init) {
      return declarator.init
    }
  }
  return undefined
}

const quote = (value: string, quoteCharacter: string): string => {
  if (quoteCharacter === '`') {
    return `\`${value.replaceAll('\\', '\\\\').replaceAll('`', '\\`').replaceAll('${', '\\${')}\``
  }
  if (quoteCharacter === '"') {
    return JSON.stringify(value)
  }
  return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const expected = getExpectedName(context.filename)
  if (expected === undefined) {
    return {}
  }
  const { sourceCode } = context

  return {
    ExportNamedDeclaration(node: ESTree.ExportNamedDeclaration): void {
      const init = getNameInit(node)
      if (!init) {
        return
      }
      const actual = getStaticString(init)
      if (actual === undefined || actual === expected) {
        return
      }
      context.report({
        data: { actual, expected },
        fix(fixer) {
          const quoteCharacter = sourceCode.getText(init).charAt(0)
          return fixer.replaceText(init, quote(expected, quoteCharacter))
        },
        messageId: 'nameMismatch',
        node: init,
      })
    },
  }
}
