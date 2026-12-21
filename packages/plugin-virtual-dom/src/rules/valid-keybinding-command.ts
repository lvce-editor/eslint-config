import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import { getProperty, isObjectExpressionNode, isStringLiteral } from './ast.ts'
import { type CommandMap, getClosestMatch, getCommandMap, hasMethod, normalizePrefix, splitCommand } from './command-map.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require keybinding commands of a view to exist in the command map of its package',
  },
  hasSuggestions: true,
  messages: {
    replaceCommand: 'Use `{{suggestion}}`.',
    unknownCommand: 'Keybinding command `{{command}}` does not exist: the command map has no `{{method}}` command.',
    unknownCommandWithSuggestion:
      'Keybinding command `{{command}}` does not exist: the command map has no `{{method}}` command. Did you mean `{{suggestion}}`?',
  },
  schema: [],
  type: 'problem',
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  let commandMap: CommandMap | undefined
  let commandMapLoaded = false
  // The command map is only read from disk once the file turns out to contain a keybinding.
  const getPackageCommandMap = (): CommandMap | undefined => {
    if (!commandMapLoaded) {
      commandMap = getCommandMap(context.filename)
      commandMapLoaded = true
    }
    return commandMap
  }
  return {
    ObjectExpression(node: ESTree.ObjectExpression): void {
      if (!isObjectExpressionNode(node) || !getProperty(node, 'key')) {
        return
      }
      const commandNode = getProperty(node, 'command')?.value
      if (!isStringLiteral(commandNode)) {
        return
      }
      const command = commandNode.value
      const split = splitCommand(command)
      if (!split) {
        return
      }
      const { method, prefix } = split
      const packageCommandMap = getPackageCommandMap()
      // Keybindings can also run commands of other workers, for example `Editor.executeWidgetCommand`,
      // so only commands with a prefix of this package are checked. The prefix of a keybinding is the view id
      // (`Source Control.acceptInput`) and can be spelled differently than the command map prefix
      // (`SourceControl.acceptInput`), so the method must exist under any prefix of the command map.
      if (!packageCommandMap?.prefixes.has(normalizePrefix(prefix)) || hasMethod(packageCommandMap, method)) {
        return
      }
      const closestMethod = getClosestMatch(method, packageCommandMap.methods)
      if (closestMethod === undefined) {
        context.report({
          data: { command, method },
          messageId: 'unknownCommand',
          node: commandNode,
        })
        return
      }
      const suggestion = `${prefix}.${closestMethod}`
      const raw = context.sourceCode.getText(commandNode)
      // Only the method is replaced, so the quotes and the spelling of the prefix stay as written.
      const canReplace = raw.slice(-1 - method.length, -1) === method
      context.report({
        data: { command, method, suggestion },
        messageId: 'unknownCommandWithSuggestion',
        node: commandNode,
        suggest: canReplace
          ? [
              {
                data: { suggestion },
                fix: (fixer): Rule.Fix => fixer.replaceText(commandNode, `${raw.slice(0, -1 - method.length)}${closestMethod}${raw.slice(-1)}`),
                messageId: 'replaceCommand',
              },
            ]
          : [],
      })
    },
  }
}
