import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'

const defaultSuffixes: readonly string[] = ['States']

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require a *States namespace import of a *States module to use the module name as alias',
  },
  fixable: 'code',
  messages: {
    mismatch: "Namespace import '{{alias}}' does not match the module it imports. Use '{{expected}}' as alias for '{{source}}'.",
  },
  schema: [
    {
      additionalProperties: false,
      properties: {
        suffixes: {
          items: {
            minLength: 1,
            type: 'string',
          },
          type: 'array',
          uniqueItems: true,
        },
      },
      type: 'object',
    },
  ],
  type: 'suggestion',
}

const identifierRegex = /^[A-Za-z_$][\w$]*$/

const isRelative = (source: string): boolean => {
  return source.startsWith('./') || source.startsWith('../')
}

const stripExtension = (fileName: string): string => {
  const dotIndex = fileName.indexOf('.')
  if (dotIndex === -1) {
    return fileName
  }
  return fileName.slice(0, dotIndex)
}

const getModuleName = (source: string): string | undefined => {
  if (!isRelative(source)) {
    return undefined
  }
  const segments = source.split('/')
  const baseName = stripExtension(segments.at(-1) ?? '')
  const moduleName = baseName === 'index' ? (segments.at(-2) ?? '') : baseName
  if (!identifierRegex.test(moduleName)) {
    return undefined
  }
  return moduleName
}

const hasSuffix = (name: string, suffix: string): boolean => {
  return name.length > suffix.length && name.endsWith(suffix)
}

const shareSuffix = (alias: string, moduleName: string, suffixes: readonly string[]): boolean => {
  return suffixes.some((suffix) => hasSuffix(alias, suffix) && hasSuffix(moduleName, suffix))
}

const isNameTaken = (context: Rule.RuleContext, name: string): boolean => {
  const { scopeManager } = context.sourceCode
  for (const scope of scopeManager.scopes) {
    if (scope.set.has(name)) {
      return true
    }
  }
  const { globalScope } = scopeManager
  if (!globalScope) {
    return false
  }
  return globalScope.through.some((reference) => reference.identifier.name === name)
}

interface WithParent {
  readonly parent?: ESTree.Node
}

interface WithRange {
  readonly range?: [number, number]
}

const isSameRange = (a: WithRange, b: WithRange): boolean => {
  return a.range !== undefined && b.range !== undefined && a.range[0] === b.range[0] && a.range[1] === b.range[1]
}

const getReplacement = (identifier: Scope.Reference['identifier'], expected: string): string => {
  const { parent } = identifier as WithParent
  if (parent?.type === 'Property' && parent.shorthand) {
    return `${identifier.name}: ${expected}`
  }
  if (parent?.type === 'ExportSpecifier' && isSameRange(parent.local, parent.exported)) {
    return `${expected} as ${identifier.name}`
  }
  return expected
}

const createFix = (
  context: Rule.RuleContext,
  local: ESTree.Identifier,
  variable: Scope.Variable | undefined,
  expected: string,
): Rule.ReportFixer | null => {
  if (!variable || isNameTaken(context, expected)) {
    return null
  }
  return (fixer) => {
    const fixes = [fixer.replaceText(local, expected)]
    const seen = new Set<Scope.Reference['identifier']>([local])
    for (const reference of variable.references) {
      const { identifier } = reference
      if (seen.has(identifier)) {
        continue
      }
      seen.add(identifier)
      fixes.push(fixer.replaceText(identifier, getReplacement(identifier, expected)))
    }
    return fixes
  }
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const [options] = context.options as [{ readonly suffixes?: readonly string[] }?]
  const suffixes = options?.suffixes ?? defaultSuffixes
  return {
    ImportDeclaration(node: ESTree.ImportDeclaration): void {
      if (node.specifiers.length !== 1) {
        return
      }
      const [specifier] = node.specifiers
      if (specifier.type !== 'ImportNamespaceSpecifier' || typeof node.source.value !== 'string') {
        return
      }
      const source = node.source.value
      const expected = getModuleName(source)
      const alias = specifier.local.name
      if (expected === undefined || alias === expected || !shareSuffix(alias, expected, suffixes)) {
        return
      }
      const [variable] = context.sourceCode.getDeclaredVariables(specifier)
      context.report({
        data: {
          alias,
          expected,
          source,
        },
        fix: createFix(context, specifier.local, variable, expected),
        messageId: 'mismatch',
        node: specifier.local,
      })
    },
  }
}
