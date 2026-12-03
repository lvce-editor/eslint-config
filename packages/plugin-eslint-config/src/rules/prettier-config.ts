import type { DocumentNode, MemberNode, ValueNode } from '@humanwhocodes/momoa'
import type { Rule } from 'eslint'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require the shared Prettier configuration in package.json',
  },
  fixable: 'code',
  messages: {
    differentPrettierConfig: 'Use the shared Prettier configuration {{expected}} in package.json.',
    missingPrettierConfig: 'Add the shared Prettier configuration "prettier": {{expected}} to the root package.json.',
  },
  schema: [
    {
      additionalProperties: false,
      properties: {
        config: {
          type: 'object',
        },
      },
      type: 'object',
    },
  ],
  type: 'suggestion',
}

const defaultConfig: Readonly<Record<string, unknown>> = {
  printWidth: 150,
  semi: false,
  singleQuote: true,
}

const prettierConfigFiles = [
  '.prettierrc',
  '.prettierrc.json',
  '.prettierrc.json5',
  '.prettierrc.yaml',
  '.prettierrc.yml',
  '.prettierrc.toml',
  '.prettierrc.js',
  '.prettierrc.cjs',
  '.prettierrc.mjs',
  '.prettierrc.ts',
  'prettier.config.js',
  'prettier.config.cjs',
  'prettier.config.mjs',
  'prettier.config.ts',
]

const getMemberName = (member: MemberNode): string | undefined => {
  if (member.name.type === 'String') {
    return member.name.value
  }
  return member.name.type === 'Identifier' ? member.name.name : undefined
}

const toPlainValue = (node: ValueNode): unknown => {
  switch (node.type) {
    case 'Array':
      return node.elements.map((element) => toPlainValue(element.value))
    case 'Boolean':
    case 'Number':
    case 'String':
      return node.value
    case 'Null':
      return null
    case 'Object': {
      const result: Record<string, unknown> = {}
      for (const member of node.members) {
        const name = getMemberName(member)
        if (name !== undefined) {
          result[name] = toPlainValue(member.value)
        }
      }
      return result
    }
    default:
      return undefined
  }
}

const isSameConfig = (actual: unknown, expected: Readonly<Record<string, unknown>>): boolean => {
  if (typeof actual !== 'object' || actual === null || Array.isArray(actual)) {
    return false
  }
  const expectedKeys = Object.keys(expected)
  return (
    Object.keys(actual).length === expectedKeys.length &&
    expectedKeys.every((key) => Object.hasOwn(actual, key) && (actual as Record<string, unknown>)[key] === expected[key])
  )
}

const hasPrettierConfigFile = (directory: string): boolean => {
  return prettierConfigFiles.some((file) => existsSync(join(directory, file)))
}

const getIndentation = (text: string, offset: number): string => {
  const lineStart = text.lastIndexOf('\n', offset - 1) + 1
  return /^[ \t]*/.exec(text.slice(lineStart))?.[0] ?? ''
}

export const create = (context: Rule.RuleContext): { readonly Document: (node: DocumentNode) => void } => {
  const [options] = context.options as [{ readonly config?: Readonly<Record<string, unknown>> }?]
  const expected = options?.config ?? defaultConfig
  const { sourceCode } = context

  const formatConfig = (indentation: string): string => {
    const inner = JSON.stringify(expected, null, 2).split('\n')
    return inner.map((line, index) => (index === 0 ? line : `${indentation}${line}`)).join('\n')
  }

  return {
    Document(node: DocumentNode): void {
      if (node.body.type !== 'Object') {
        return
      }
      const { members } = node.body
      const prettier = members.find((member) => getMemberName(member) === 'prettier')
      const expectedText = JSON.stringify(expected)
      if (prettier) {
        if (isSameConfig(toPlainValue(prettier.value), expected)) {
          return
        }
        context.report({
          data: { expected: expectedText },
          fix: (fixer) => {
            const indentation = getIndentation(sourceCode.text, prettier.loc.start.offset)
            return fixer.replaceTextRange([prettier.value.loc.start.offset, prettier.value.loc.end.offset], formatConfig(indentation))
          },
          loc: prettier.name.loc,
          messageId: 'differentPrettierConfig',
        })
        return
      }
      // Only workspace roots need their own entry; workspace packages and Prettier config files are left alone.
      const isWorkspaceRoot = members.some((member) => getMemberName(member) === 'workspaces')
      if (!isWorkspaceRoot || hasPrettierConfigFile(dirname(context.filename))) {
        return
      }
      context.report({
        data: { expected: expectedText },
        loc: node.body.loc,
        messageId: 'missingPrettierConfig',
      })
    },
  }
}
