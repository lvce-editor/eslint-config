import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import { getProperty, isArrayExpressionNode, isObjectExpressionNode, isStringLiteral } from './ast.ts'
import { type CommandMap, getClosestMatch, getCommandMap, hasMethod } from './command-map.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require the command of an event listener to exist in the command map of its package',
  },
  hasSuggestions: true,
  messages: {
    replaceCommand: 'Use `{{suggestion}}`.',
    unknownCommand: 'Event listener command `{{command}}` does not exist in the command map.',
    unknownCommandWithSuggestion: 'Event listener command `{{command}}` does not exist in the command map. Did you mean `{{suggestion}}`?',
  },
  schema: [],
  type: 'problem',
}

// Parameters such as `event.clientX` are read from the event, they are not commands.
const eventExpressionPrefix = 'event.'

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  let commandMap: CommandMap | undefined
  let commandMapLoaded = false
  // The command map is only read from disk once the file turns out to contain an event listener.
  const getPackageCommandMap = (): CommandMap | undefined => {
    if (!commandMapLoaded) {
      commandMap = getCommandMap(context.filename)
      commandMapLoaded = true
    }
    return commandMap
  }
  return {
    ObjectExpression(node: ESTree.ObjectExpression): void {
      if (!isObjectExpressionNode(node) || !getProperty(node, 'name')) {
        return
      }
      const params = getProperty(node, 'params')?.value
      if (!isArrayExpressionNode(params)) {
        return
      }
      const [commandNode] = params.elements
      if (!isStringLiteral(commandNode)) {
        return
      }
      const command = commandNode.value
      if (command === '' || command.startsWith(eventExpressionPrefix)) {
        return
      }
      const packageCommandMap = getPackageCommandMap()
      if (!packageCommandMap) {
        return
      }
      // The renderer sends `Viewlet.executeViewletCommand(uid, ...params)`, and the first parameter is looked up in
      // the command ids of the view: the keys of the command map without their prefix. A parameter that has a prefix
      // itself, such as `FindWidget.handleInput`, is looked up as it is.
      const isFullCommand = command.includes('.')
      if (isFullCommand ? packageCommandMap.commands.has(command) : hasMethod(packageCommandMap, command)) {
        return
      }
      const suggestion = getClosestMatch(command, isFullCommand ? packageCommandMap.commands : packageCommandMap.methods)
      if (suggestion === undefined) {
        context.report({
          data: { command },
          messageId: 'unknownCommand',
          node: commandNode,
        })
        return
      }
      const raw = context.sourceCode.getText(commandNode)
      // Only the text between the quotes is replaced, so the quotes stay as written.
      const canReplace = raw.slice(1, -1) === command
      context.report({
        data: { command, suggestion },
        messageId: 'unknownCommandWithSuggestion',
        node: commandNode,
        suggest: canReplace
          ? [
              {
                data: { suggestion },
                fix: (fixer): Rule.Fix => fixer.replaceText(commandNode, `${raw.slice(0, 1)}${suggestion}${raw.slice(-1)}`),
                messageId: 'replaceCommand',
              },
            ]
          : [],
      })
    },
  }
}
