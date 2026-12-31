import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow reading several preferences with one request each in the same function',
  },
  messages: {
    noRepeatedPreferenceReads:
      'This function reads {{count}} preferences with one request each. Read them with one `RendererWorker.invoke("Preferences.getMany", keys)` request and take the values in order.',
  },
  schema: [],
  type: 'suggestion',
}

const functionTypes = new Set(['ArrowFunctionExpression', 'FunctionDeclaration', 'FunctionExpression'])

const preferenceGetName = 'Preferences.get'

const getPropertyName = (node: ESTree.MemberExpression): string | undefined => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  if (node.computed && node.property.type === 'Literal' && typeof node.property.value === 'string') {
    return node.property.value
  }
  return undefined
}

const getCalleeName = (callee: ESTree.Expression | ESTree.Super): string | undefined => {
  if (callee.type === 'Identifier') {
    return callee.name
  }
  if (callee.type === 'MemberExpression') {
    return getPropertyName(callee)
  }
  return undefined
}

// `getPreference(key)`, `RendererWorker.getPreference(key)`, `Preferences.get(key)` and `invoke('Preferences.get', key)`.
// `ApplicationRpc.invoke(applicationId, 'Preferences.get', key)` has the method name in its second argument.
const isPreferenceRead = (node: ESTree.CallExpression): boolean => {
  const name = getCalleeName(node.callee)
  if (name === 'getPreference') {
    return true
  }
  if (node.callee.type === 'MemberExpression' && node.callee.object.type === 'Identifier' && node.callee.object.name === 'Preferences') {
    return name === 'get'
  }
  if (name === 'invoke') {
    return node.arguments.slice(0, 2).some((argument) => argument.type === 'Literal' && argument.value === preferenceGetName)
  }
  return false
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  // Preference reads per enclosing function. A read inside a nested function belongs to that function only.
  const readsByFunction = new Map<ESTree.Node, ESTree.CallExpression[]>()

  const getEnclosingFunction = (node: Rule.Node): ESTree.Node => {
    let current: Rule.Node = node
    while (current.parent && current.parent.type !== 'Program') {
      current = current.parent
      if (functionTypes.has(current.type)) {
        return current
      }
    }
    return current.parent ?? current
  }

  return {
    CallExpression(node: ESTree.CallExpression & Rule.NodeParentExtension): void {
      if (!isPreferenceRead(node)) {
        return
      }
      const fn = getEnclosingFunction(node)
      const reads = readsByFunction.get(fn) ?? []
      reads.push(node)
      readsByFunction.set(fn, reads)
    },
    'Program:exit'(): void {
      for (const reads of readsByFunction.values()) {
        if (reads.length < 2) {
          continue
        }
        // One read is allowed. Report each later read so the first one still marks where the batch starts.
        for (const read of reads.slice(1)) {
          context.report({
            data: { count: reads.length },
            messageId: 'noRepeatedPreferenceReads',
            node: read,
          })
        }
      }
    },
  }
}
