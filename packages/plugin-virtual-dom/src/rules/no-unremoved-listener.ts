import type { Rule, Scope, SourceCode } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow event listeners on long-lived targets such as `window` or `document` that are added inside a function and never removed',
  },
  messages: {
    inlineHandler:
      'Inline listener added to long-lived `{{target}}` can never be removed. Use a named handler and remove it on dispose, or pass an AbortSignal.',
    neverRemoved: 'Listener added to long-lived `{{target}}` is never removed. Remove it on dispose or pass an AbortSignal.',
  },
  type: 'problem',
}

const globalObjectNames = new Set(['globalThis', 'self', 'window'])

const documentChildNames = new Set(['body', 'documentElement'])

interface ListenerCall {
  readonly eventName: string | undefined
  readonly handler: ESTree.Node | undefined
  readonly node: ESTree.CallExpression
  readonly target: ESTree.Expression
}

// Strips TypeScript wrappers such as `window!` or `document as Document`.
const unwrap = (node: ESTree.Node): ESTree.Node => {
  const wrapper = node as unknown as { readonly expression?: ESTree.Node; readonly type: string }
  if ((wrapper.type === 'TSNonNullExpression' || wrapper.type === 'TSAsExpression') && wrapper.expression) {
    return unwrap(wrapper.expression)
  }
  return node
}

const getStaticMemberName = (node: ESTree.MemberExpression): string | undefined => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  if (node.property.type === 'Literal' && typeof node.property.value === 'string') {
    return node.property.value
  }
  return undefined
}

const isGlobalObject = (node: ESTree.Node): boolean => {
  const current = unwrap(node)
  if (current.type === 'Identifier') {
    return globalObjectNames.has(current.name)
  }
  if (current.type === 'MemberExpression') {
    const name = getStaticMemberName(current)
    return name !== undefined && globalObjectNames.has(name) && isGlobalObject(current.object)
  }
  return false
}

// Matches `name` and `window.name`, `globalThis.name`, `self.name`.
const isGlobal = (node: ESTree.Node, name: string): boolean => {
  const current = unwrap(node)
  if (current.type === 'Identifier') {
    return current.name === name
  }
  if (current.type === 'MemberExpression') {
    return getStaticMemberName(current) === name && isGlobalObject(current.object)
  }
  return false
}

const isMatchMediaCall = (node: ESTree.Node): boolean => {
  const current = unwrap(node)
  return current.type === 'CallExpression' && isGlobal(current.callee, 'matchMedia')
}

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

// Resolves `const query = matchMedia(...)` so that `query.addEventListener(...)` is checked as well.
const isMatchMediaVariable = (node: ESTree.Identifier, scope: Scope.Scope): boolean => {
  const variable = findVariable(scope, node.name)
  if (!variable || variable.defs.length !== 1) {
    return false
  }
  const [definition] = variable.defs
  if (definition.type !== 'Variable' || definition.parent.kind !== 'const') {
    return false
  }
  return definition.node.init !== null && definition.node.init !== undefined && isMatchMediaCall(definition.node.init)
}

const isLongLivedTarget = (node: ESTree.Node, scope: Scope.Scope): boolean => {
  const current = unwrap(node)
  if (isGlobalObject(current) || isGlobal(current, 'document') || isGlobal(current, 'visualViewport') || isMatchMediaCall(current)) {
    return true
  }
  if (current.type === 'Identifier') {
    return isMatchMediaVariable(current, scope)
  }
  if (current.type === 'MemberExpression') {
    const name = getStaticMemberName(current)
    if (name !== undefined && documentChildNames.has(name) && isGlobal(current.object, 'document')) {
      return true
    }
    return isGlobal(current.object, 'navigator')
  }
  return false
}

const getListenerMethodName = (node: ESTree.CallExpression): string | undefined => {
  const callee = unwrap(node.callee)
  if (callee.type !== 'MemberExpression') {
    return undefined
  }
  return getStaticMemberName(callee)
}

const getEventName = (node: ESTree.Node | undefined, sourceCode: SourceCode): string | undefined => {
  if (!node) {
    return undefined
  }
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return `'${node.value}'`
  }
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return `'${node.quasis[0].value.cooked ?? node.quasis[0].value.raw}'`
  }
  return sourceCode.getText(node)
}

const isInlineHandler = (node: ESTree.Node): boolean => {
  const current = unwrap(node)
  if (current.type === 'ArrowFunctionExpression' || current.type === 'FunctionExpression') {
    return true
  }
  // `handler.bind(this)` creates a new function on every call, so it can't be removed either.
  if (current.type === 'CallExpression') {
    const callee = unwrap(current.callee)
    return callee.type === 'MemberExpression' && getStaticMemberName(callee) === 'bind'
  }
  return false
}

const getPropertyName = (property: ESTree.Property): string | undefined => {
  if (!property.computed && property.key.type === 'Identifier') {
    return property.key.name
  }
  if (property.key.type === 'Literal' && typeof property.key.value === 'string') {
    return property.key.value
  }
  return undefined
}

// `{ signal }` with any value, or `{ once: true }`, removes the listener without a `removeEventListener` call.
const removesItself = (node: ESTree.Node | undefined): boolean => {
  if (!node) {
    return false
  }
  const options = unwrap(node)
  if (options.type !== 'ObjectExpression') {
    return false
  }
  return options.properties.some((property) => {
    if (property.type !== 'Property') {
      return false
    }
    const name = getPropertyName(property)
    if (name === 'signal') {
      return true
    }
    return name === 'once' && property.value.type === 'Literal' && property.value.value === true
  })
}

const isInsideFunction = (node: ESTree.Node, sourceCode: SourceCode): boolean => {
  return sourceCode
    .getAncestors(node)
    .some(
      (ancestor) => ancestor.type === 'ArrowFunctionExpression' || ancestor.type === 'FunctionDeclaration' || ancestor.type === 'FunctionExpression',
    )
}

const toListenerCall = (node: ESTree.CallExpression, sourceCode: SourceCode): ListenerCall | undefined => {
  const callee = unwrap(node.callee)
  if (callee.type !== 'MemberExpression' || callee.object.type === 'Super') {
    return undefined
  }
  const [eventNode, handler] = node.arguments
  return {
    eventName: getEventName(eventNode, sourceCode),
    handler,
    node,
    target: callee.object,
  }
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context
  const added: ListenerCall[] = []
  const removed: ListenerCall[] = []

  const getText = (node: ESTree.Node): string => {
    return sourceCode.getText(unwrap(node))
  }

  const isRemoved = (call: ListenerCall, handler: ESTree.Node): boolean => {
    const targetText = getText(call.target)
    const handlerText = getText(handler)
    return removed.some(
      (removal) =>
        removal.handler !== undefined &&
        getText(removal.target) === targetText &&
        removal.eventName === call.eventName &&
        getText(removal.handler) === handlerText,
    )
  }

  return {
    CallExpression(node: ESTree.CallExpression): void {
      const methodName = getListenerMethodName(node)
      if (methodName === 'removeEventListener') {
        const call = toListenerCall(node, sourceCode)
        if (call) {
          removed.push(call)
        }
        return
      }
      if (methodName !== 'addEventListener' || removesItself(node.arguments[2]) || !isInsideFunction(node, sourceCode)) {
        return
      }
      const call = toListenerCall(node, sourceCode)
      if (call && isLongLivedTarget(call.target, sourceCode.getScope(node))) {
        added.push(call)
      }
    },
    'Program:exit'(): void {
      for (const call of added) {
        const data = { target: getText(call.target) }
        if (!call.handler) {
          continue
        }
        if (isInlineHandler(call.handler)) {
          context.report({ data, messageId: 'inlineHandler', node: call.handler })
          continue
        }
        if (!isRemoved(call, call.handler)) {
          context.report({ data, messageId: 'neverRemoved', node: call.node })
        }
      }
    },
  }
}
