import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import { isCommandExecuteCall } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow sleeping through the Timeout.sleep command in E2E tests',
  },
  messages: {
    noSleepCommand: "Do not sleep with Command.execute('Timeout.sleep', ...). Wait for an observable condition instead.",
  },
  type: 'problem',
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    CallExpression(node: ESTree.CallExpression): void {
      if (!isCommandExecuteCall(node, 'Timeout.sleep')) {
        return
      }
      context.report({
        messageId: 'noSleepCommand',
        node,
      })
    },
  }
}
