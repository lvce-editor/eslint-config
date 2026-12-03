import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'
import type { RegistryMethod } from './rpc-registry-methods.ts'
import { rpcRegistryMethods } from './rpc-registry-methods.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Prefer the typed @lvce-editor/rpc-registry method over invoke with a command id',
  },
  fixable: 'code',
  messages: {
    preferRegistryMethod: "Use {{module}}.{{method}}(...) instead of {{module}}.invoke('{{commandId}}', ...).",
  },
  schema: [],
  type: 'suggestion',
}

const rpcRegistryModule = '@lvce-editor/rpc-registry'

const findVariable = (scope: Scope.Scope | null, name: string): Scope.Variable | undefined => {
  let currentScope = scope
  while (currentScope) {
    const variable = currentScope.set.get(name)
    if (variable) {
      return variable
    }
    currentScope = currentScope.upper
  }
  return undefined
}

const getImportDefinition = (variable: Scope.Variable | undefined): (Scope.Definition & { type: 'ImportBinding' }) | undefined => {
  const definition = variable?.defs[0]
  if (definition?.type !== 'ImportBinding' || definition.parent.source.value !== rpcRegistryModule) {
    return undefined
  }
  return definition
}

const getPropertyName = (node: ESTree.MemberExpression): string | undefined => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  if (node.computed && node.property.type === 'Literal' && typeof node.property.value === 'string') {
    return node.property.value
  }
  return undefined
}

const getStaticString = (node: ESTree.Node | undefined): string | undefined => {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value
  }
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0]?.value.cooked ?? undefined
  }
  return undefined
}

const acceptsArguments = (registryMethod: RegistryMethod, argumentCount: number): boolean => {
  return registryMethod.hasRest ? argumentCount >= registryMethod.parameterCount : argumentCount === registryMethod.parameterCount
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context

  // Returns the registry module name (for example RendererWorker) when the object is that rpc-registry export.
  const getRegistryModuleName = (object: ESTree.Node, node: ESTree.Node): string | undefined => {
    const scope = sourceCode.getScope(node)
    if (object.type === 'Identifier') {
      const definition = getImportDefinition(findVariable(scope, object.name))
      if (definition?.node.type !== 'ImportSpecifier') {
        return undefined
      }
      const { imported } = definition.node
      return imported.type === 'Identifier' ? imported.name : String(imported.value)
    }
    if (object.type === 'MemberExpression' && object.object.type === 'Identifier') {
      const definition = getImportDefinition(findVariable(scope, object.object.name))
      return definition?.node.type === 'ImportNamespaceSpecifier' ? getPropertyName(object) : undefined
    }
    return undefined
  }

  return {
    CallExpression(node: ESTree.SimpleCallExpression & Rule.NodeParentExtension): void {
      const { callee } = node
      if (node.optional || callee.type !== 'MemberExpression' || callee.optional || getPropertyName(callee) !== 'invoke') {
        return
      }
      const [commandIdNode, ...forwarded] = node.arguments
      const commandId = getStaticString(commandIdNode)
      if (commandId === undefined || forwarded.some((argument) => argument.type === 'SpreadElement')) {
        return
      }
      const moduleName = getRegistryModuleName(callee.object, node)
      if (moduleName === undefined || !Object.hasOwn(rpcRegistryMethods, moduleName)) {
        return
      }
      const methods = rpcRegistryMethods[moduleName]
      if (!Object.hasOwn(methods, commandId)) {
        return
      }
      const registryMethod = methods[commandId]
      if (!acceptsArguments(registryMethod, forwarded.length)) {
        return
      }
      const canFix = sourceCode.getCommentsInside(node).length === 0
      context.report({
        data: { commandId, method: registryMethod.method, module: moduleName },
        fix: canFix
          ? (fixer): Rule.Fix => {
              const objectText = sourceCode.getText(callee.object)
              const argumentText = forwarded.map((argument) => sourceCode.getText(argument)).join(', ')
              return fixer.replaceText(node, `${objectText}.${registryMethod.method}(${argumentText})`)
            }
          : null,
        messageId: 'preferRegistryMethod',
        node: callee,
      })
    },
  }
}
