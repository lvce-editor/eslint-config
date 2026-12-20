import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow discarding the render commands returned by renderer worker viewlet commands',
  },
  messages: {
    noDiscardedViewletCommands:
      "{{name}} returns render commands that must be applied. They can include Viewlet.commitPending, and dropping it leaves every later update of that view queued. Use the result, for example `await RendererWorker.invoke('Viewlet.applyCommands', commands)`, or return it.",
  },
  schema: [
    {
      additionalProperties: false,
      properties: {
        commands: {
          items: { type: 'string' },
          type: 'array',
        },
        functions: {
          items: { type: 'string' },
          type: 'array',
        },
        methods: {
          items: { type: 'string' },
          type: 'array',
        },
      },
      type: 'object',
    },
  ],
  type: 'problem',
}

interface Options {
  readonly commands?: readonly string[]
  readonly functions?: readonly string[]
  readonly methods?: readonly string[]
}

const rendererWorkerName = 'RendererWorker'

// Renderer worker commands that always resolve to render commands for the caller to apply.
const defaultCommands = ['Viewlet.hide', 'Viewlet.resize']

// `Viewlet.dispose` only returns its render commands when the third argument (deferDom) is true.
const deferredDisposeCommand = 'Viewlet.dispose'

// @lvce-editor/rpc-registry wrappers of the commands above.
const defaultMethods = ['resizeViewlet']

// `import { invoke } from '../RendererWorker/RendererWorker.ts'`
const rendererWorkerModuleRegex = /(?:^|\/)RendererWorker(?:\.[cm]?[jt]s)?$/

// Wrappers that do not change the value: optional chaining and TypeScript assertions (not part of ESTree).
const wrapperTypes = new Set(['ChainExpression', 'TSAsExpression', 'TSNonNullExpression', 'TSSatisfiesExpression', 'TSTypeAssertion'])

const promiseAllMethods = new Set(['all', 'allSettled'])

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

const isRendererWorkerModuleImport = (variable: Scope.Variable | undefined): boolean => {
  return (
    variable?.defs.some((definition) => {
      return (
        definition.type === 'ImportBinding' &&
        definition.node.type === 'ImportSpecifier' &&
        typeof definition.parent.source.value === 'string' &&
        rendererWorkerModuleRegex.test(definition.parent.source.value)
      )
    }) ?? false
  )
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

// `RendererWorker` or `RpcRegistry.RendererWorker`
const isRendererWorker = (node: ESTree.Node): boolean => {
  if (node.type === 'Identifier') {
    return node.name === rendererWorkerName
  }
  return node.type === 'MemberExpression' && getPropertyName(node) === rendererWorkerName
}

const getStringValue = (node: ESTree.Node | undefined): string | undefined => {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value
  }
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0].value.cooked ?? undefined
  }
  return undefined
}

const isTrue = (node: ESTree.Node | undefined): boolean => {
  return node?.type === 'Literal' && node.value === true
}

// The value of these parents is the value of the child, or the promise of it.
const isTransparentParent = (parent: ESTree.Node): boolean => {
  return parent.type === 'AwaitExpression' || (parent.type === 'UnaryExpression' && parent.operator === 'void') || wrapperTypes.has(parent.type)
}

const isPromiseAllCall = (node: ESTree.Node, array: ESTree.Node): node is ESTree.CallExpression => {
  if (node.type !== 'CallExpression' || node.arguments[0] !== array || node.callee.type !== 'MemberExpression') {
    return false
  }
  const { object } = node.callee
  const propertyName = getPropertyName(node.callee)
  return object.type === 'Identifier' && object.name === 'Promise' && propertyName !== undefined && promiseAllMethods.has(propertyName)
}

// Whether the value is used as a bare statement, also as `await x`, `void x` or as an item of `await Promise.all([x])`.
const isDiscarded = (node: ESTree.Node & Rule.NodeParentExtension): boolean => {
  let current: ESTree.Node & Rule.NodeParentExtension = node
  while (isTransparentParent(current.parent)) {
    current = current.parent as ESTree.Node & Rule.NodeParentExtension
  }
  const { parent } = current
  if (parent.type === 'ExpressionStatement') {
    return true
  }
  if (parent.type === 'ArrayExpression' && isPromiseAllCall(parent.parent, parent)) {
    return isDiscarded(parent.parent)
  }
  return false
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const [options = {}] = context.options as [Options?]
  const commands = new Set([...defaultCommands, ...(options.commands ?? [])])
  const methods = new Set([...defaultMethods, ...(options.methods ?? [])])
  const functions = new Set(options.functions)

  const getInvokeName = (node: ESTree.CallExpression, prefix: string): string | undefined => {
    const command = getStringValue(node.arguments[0])
    if (command === undefined) {
      return undefined
    }
    if (commands.has(command) || (command === deferredDisposeCommand && isTrue(node.arguments[2]))) {
      return `${prefix}invoke('${command}')`
    }
    return undefined
  }

  // Returns a display name when the call resolves to render commands.
  const getCommandsCallName = (node: ESTree.CallExpression): string | undefined => {
    const { callee } = node
    if (callee.type === 'Identifier') {
      if (functions.has(callee.name)) {
        return callee.name
      }
      if (callee.name !== 'invoke' && !methods.has(callee.name)) {
        return undefined
      }
      if (!isRendererWorkerModuleImport(findVariable(context.sourceCode.getScope(node), callee.name))) {
        return undefined
      }
      return callee.name === 'invoke' ? getInvokeName(node, '') : callee.name
    }
    if (callee.type !== 'MemberExpression') {
      return undefined
    }
    const propertyName = getPropertyName(callee)
    if (propertyName === undefined) {
      return undefined
    }
    if (functions.has(propertyName)) {
      return propertyName
    }
    if (!isRendererWorker(callee.object)) {
      return undefined
    }
    if (propertyName === 'invoke') {
      return getInvokeName(node, `${rendererWorkerName}.`)
    }
    return methods.has(propertyName) ? `${rendererWorkerName}.${propertyName}` : undefined
  }

  return {
    CallExpression(node: ESTree.CallExpression & Rule.NodeParentExtension): void {
      const name = getCommandsCallName(node)
      if (name === undefined || !isDiscarded(node)) {
        return
      }
      context.report({
        data: { name },
        messageId: 'noDiscardedViewletCommands',
        node,
      })
    },
  }
}
