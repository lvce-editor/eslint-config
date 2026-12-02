import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'
import { isCommandExecuteCall } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: "Prefer Settings.update over Command.execute('Preferences.update')",
  },
  fixable: 'code',
  messages: {
    preferSettingsUpdate: "Use Settings.update(...) instead of Command.execute('Preferences.update', ...).",
  },
  type: 'suggestion',
}

const isInScope = (scope: Scope.Scope | null, name: string): boolean => {
  let current = scope
  while (current) {
    if (current.set.has(name)) {
      return true
    }
    current = current.upper
  }
  return false
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context

  return {
    CallExpression(node: ESTree.CallExpression): void {
      if (!isCommandExecuteCall(node, 'Preferences.update')) {
        return
      }
      const commandObject = node.callee.object
      const settingsArguments = node.arguments.slice(1)
      const settingsObject = commandObject.type === 'MemberExpression' ? `${sourceCode.getText(commandObject.object)}.Settings` : 'Settings'
      const canFix =
        settingsArguments.length === 1 &&
        settingsArguments[0].type !== 'SpreadElement' &&
        (commandObject.type === 'MemberExpression' || isInScope(sourceCode.getScope(node), 'Settings'))
      context.report({
        fix: canFix
          ? (fixer): Rule.Fix => {
              return fixer.replaceText(node, `${settingsObject}.update(${sourceCode.getText(settingsArguments[0])})`)
            }
          : null,
        messageId: 'preferSettingsUpdate',
        node,
      })
    },
  }
}
