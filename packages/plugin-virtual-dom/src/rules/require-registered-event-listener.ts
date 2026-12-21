import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'
import { isAbsolute } from 'node:path'
import { getStaticPropertyName, isPropertyNode } from './ast.ts'
import { createResolver, type RegisteredListeners } from './event-listener-registrations.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require event listeners that are attached to virtual-dom nodes to be registered',
  },
  messages: {
    unregistered:
      '`{{name}}` is attached to this node, but no `{ name: {{name}}, params: [...] }` event listener is registered in this package, so the event is ignored.',
  },
  type: 'problem',
}

interface ListenerReference {
  readonly imported: string
  readonly node: ESTree.Node
  readonly source: string
}

const eventPropertyRegex = /^on[A-Z]/

const transparentTypes = new Set(['TSAsExpression', 'TSNonNullExpression', 'TSSatisfiesExpression', 'TSTypeAssertion'])

const findVariable = (scope: Scope.Scope, name: string): Scope.Variable | undefined => {
  let current: Scope.Scope | null = scope
  while (current) {
    const variable = current.set.get(name)
    if (variable) {
      return variable
    }
    current = current.upper
  }
  return undefined
}

const getImportDefinition = (context: Rule.RuleContext, identifier: ESTree.Identifier): Scope.Definition | undefined => {
  const variable = findVariable(context.sourceCode.getScope(identifier), identifier.name)
  const definition = variable?.defs[0]
  return definition?.type === 'ImportBinding' ? definition : undefined
}

const getImportSource = (definition: Scope.Definition): string | undefined => {
  const { parent } = definition
  if (parent?.type !== 'ImportDeclaration' || typeof parent.source.value !== 'string') {
    return undefined
  }
  return parent.source.value
}

const getImportedName = (specifier: ESTree.ImportSpecifier): string | undefined => {
  const { imported } = specifier
  if (imported.type === 'Identifier') {
    return imported.name
  }
  return typeof imported.value === 'string' ? imported.value : undefined
}

const getNamespaceReference = (context: Rule.RuleContext, node: ESTree.MemberExpression): ListenerReference | undefined => {
  if (node.computed || node.object.type !== 'Identifier' || node.property.type !== 'Identifier') {
    return undefined
  }
  const definition = getImportDefinition(context, node.object)
  if (definition?.node.type !== 'ImportNamespaceSpecifier') {
    return undefined
  }
  const source = getImportSource(definition)
  return source === undefined ? undefined : { imported: node.property.name, node, source }
}

const getNamedReference = (context: Rule.RuleContext, node: ESTree.Identifier): ListenerReference | undefined => {
  const definition = getImportDefinition(context, node)
  if (definition?.node.type !== 'ImportSpecifier') {
    return undefined
  }
  const source = getImportSource(definition)
  const imported = getImportedName(definition.node)
  return source === undefined || imported === undefined ? undefined : { imported, node, source }
}

const getListenerReferences = (context: Rule.RuleContext, node: ESTree.Node): readonly ListenerReference[] => {
  if (transparentTypes.has(node.type) && 'expression' in node) {
    return getListenerReferences(context, node.expression as ESTree.Node)
  }
  if (node.type === 'ConditionalExpression') {
    return [...getListenerReferences(context, node.consequent), ...getListenerReferences(context, node.alternate)]
  }
  if (node.type === 'LogicalExpression') {
    return [...getListenerReferences(context, node.left), ...getListenerReferences(context, node.right)]
  }
  let reference: ListenerReference | undefined
  if (node.type === 'MemberExpression') {
    reference = getNamespaceReference(context, node)
  } else if (node.type === 'Identifier') {
    reference = getNamedReference(context, node)
  }
  return reference ? [reference] : []
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { filename, sourceCode } = context
  if (!isAbsolute(filename)) {
    return {}
  }
  const resolver = createResolver(context.languageOptions.parser, filename, sourceCode.ast)
  let registered: RegisteredListeners | undefined
  let resolved = false
  const getRegistered = (): RegisteredListeners | undefined => {
    if (!resolved) {
      registered = resolver.getRegisteredListeners()
      resolved = true
    }
    return registered
  }
  const isUnregistered = (reference: ListenerReference): boolean => {
    const constant = resolver.getConstant(reference.source, reference.imported)
    // String ids can also be resolved through the legacy `Events` map of the renderer process, so only numeric ids need a registration.
    if (typeof constant?.value !== 'number') {
      return false
    }
    const listeners = getRegistered()
    return listeners !== undefined && listeners.modules.has(constant.path) && !listeners.values.has(constant.value)
  }
  return {
    Property(node: ESTree.Property): void {
      if (!isPropertyNode(node)) {
        return
      }
      const name = getStaticPropertyName(node)
      if (name === undefined || !eventPropertyRegex.test(name)) {
        return
      }
      for (const reference of getListenerReferences(context, node.value)) {
        if (isUnregistered(reference)) {
          context.report({
            data: {
              name: sourceCode.getText(reference.node),
            },
            messageId: 'unregistered',
            node: reference.node,
          })
        }
      }
    },
  }
}
