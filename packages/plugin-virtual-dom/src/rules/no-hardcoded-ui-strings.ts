import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import { getStaticPropertyName, isIdentifierNode, isPropertyNode, isStringLiteral, isTemplateLiteralNode, isVirtualDomNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow hardcoded user-facing strings in virtual-dom nodes',
  },
  messages: {
    noHardcodedUiString: 'Move the user-facing text "{{value}}" into a strings module (for example UiStrings) so it can be translated.',
  },
  schema: [
    {
      additionalProperties: false,
      properties: {
        allow: {
          items: { type: 'string' },
          type: 'array',
        },
      },
      type: 'object',
    },
  ],
  type: 'suggestion',
}

const userFacingProperties = new Set([
  'alt',
  'ariaDescription',
  'ariaLabel',
  'ariaPlaceholder',
  'ariaRoleDescription',
  'ariaValueText',
  'placeholder',
  'text',
  'title',
])

// Two or more letters in a row; symbols such as "×", "…" or "+" and numbers are not words.
const wordPattern = /\p{L}{2,}/u

const getStaticText = (node: unknown): string | undefined => {
  if (isStringLiteral(node)) {
    return node.value
  }
  if (isTemplateLiteralNode(node)) {
    return node.quasis.map((quasi) => quasi.value.cooked ?? quasi.value.raw).join('')
  }
  return undefined
}

const isVirtualDomImport = (source: unknown): boolean => {
  return typeof source === 'string' && source.includes('virtual-dom')
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const [options] = context.options as [{ readonly allow?: readonly string[] }?]
  const allowed = new Set(options?.allow)
  const textHelperNames = new Set<string>()

  const check = (node: ESTree.Node | undefined): void => {
    const value = getStaticText(node)
    if (!node || value === undefined || !wordPattern.test(value) || allowed.has(value)) {
      return
    }
    context.report({
      data: { value },
      messageId: 'noHardcodedUiString',
      node,
    })
  }

  return {
    CallExpression(node: ESTree.CallExpression): void {
      if (isIdentifierNode(node.callee) && textHelperNames.has(node.callee.name)) {
        check(node.arguments[0])
      }
    },
    ImportDeclaration(node: ESTree.ImportDeclaration): void {
      if (!isVirtualDomImport(node.source.value)) {
        return
      }
      for (const specifier of node.specifiers) {
        if (specifier.type === 'ImportSpecifier' && specifier.imported.type === 'Identifier' && specifier.imported.name === 'text') {
          textHelperNames.add(specifier.local.name)
        }
      }
    },
    ObjectExpression(node: ESTree.ObjectExpression): void {
      if (!isVirtualDomNode(node)) {
        return
      }
      for (const property of node.properties) {
        if (!isPropertyNode(property)) {
          continue
        }
        const name = getStaticPropertyName(property)
        if (name && userFacingProperties.has(name)) {
          check(property.value)
        }
      }
    },
  }
}
