import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow building JSON-RPC messages for LVCE commands by hand',
  },
  messages: {
    noManualJsonRpcMessage:
      "Do not build JSON-RPC messages by hand. Use rpc.send('{{method}}', ...) or rpc.invoke('{{method}}', ...) from @lvce-editor/rpc instead.",
  },
  schema: [],
  type: 'suggestion',
}

// LVCE command ids look like Namespace.method. Other JSON-RPC protocols, such as the
// Language Server Protocol (initialize, textDocument/didOpen), are not reported.
const commandIdPattern = /^[A-Z][A-Za-z0-9]*\.[A-Za-z0-9]+$/

const getPropertyName = (property: ESTree.Property): string | undefined => {
  if (property.computed) {
    return undefined
  }
  if (property.key.type === 'Identifier') {
    return property.key.name
  }
  return property.key.type === 'Literal' && typeof property.key.value === 'string' ? property.key.value : undefined
}

const getStringProperty = (node: ESTree.ObjectExpression, name: string): string | undefined => {
  for (const property of node.properties) {
    if (
      property.type === 'Property' &&
      getPropertyName(property) === name &&
      property.value.type === 'Literal' &&
      typeof property.value.value === 'string'
    ) {
      return property.value.value
    }
  }
  return undefined
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    ObjectExpression(node: ESTree.ObjectExpression): void {
      if (getStringProperty(node, 'jsonrpc') !== '2.0') {
        return
      }
      const method = getStringProperty(node, 'method')
      if (method === undefined || !commandIdPattern.test(method)) {
        return
      }
      context.report({
        data: { method },
        messageId: 'noManualJsonRpcMessage',
        node,
      })
    },
  }
}
