import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import { getProperty, isArrayExpressionNode, isObjectExpressionNode, isStringLiteral, type LiteralNode } from './ast.ts'
import { type CommandMap, getClosestMatch, getCommandMap, hasMethod, normalizePrefix, splitCommand } from './command-map.ts'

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

// A view returns its event listeners from this command. The renderer then sends the events of the view back to it.
const renderEventListenersMethod = 'renderEventListeners'

// Editor command that forwards an event to the worker of an editor widget:
// `['executeWidgetCommand', 'FindWidget', 'FindWidget.handleInput', ...]`
const widgetCommand = 'executeWidgetCommand'

const widgetCommandIndex = 2

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  type StringLiteralNode = LiteralNode & { value: string }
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
  const report = (node: StringLiteralNode, candidates: ReadonlySet<string>): void => {
    const command = node.value
    const suggestion = getClosestMatch(command, candidates)
    if (suggestion === undefined) {
      context.report({
        data: { command },
        messageId: 'unknownCommand',
        node,
      })
      return
    }
    const raw = context.sourceCode.getText(node)
    // Only the text between the quotes is replaced, so the quotes stay as written.
    const canReplace = raw.slice(1, -1) === command
    context.report({
      data: { command, suggestion },
      messageId: 'unknownCommandWithSuggestion',
      node,
      suggest: canReplace
        ? [
            {
              data: { suggestion },
              fix: (fixer): Rule.Fix => fixer.replaceText(node, `${raw.slice(0, 1)}${suggestion}${raw.slice(-1)}`),
              messageId: 'replaceCommand',
            },
          ]
        : [],
    })
  }
  // A command with a prefix is looked up as it is. Other packages own the commands of other prefixes.
  const checkFullCommand = (node: StringLiteralNode, packageCommandMap: CommandMap): void => {
    const split = splitCommand(node.value)
    if (!split || !packageCommandMap.prefixes.has(normalizePrefix(split.prefix)) || packageCommandMap.commands.has(node.value)) {
      return
    }
    report(node, packageCommandMap.commands)
  }
  const checkCommand = (node: StringLiteralNode, packageCommandMap: CommandMap): void => {
    const command = node.value
    // The renderer sends `Viewlet.executeViewletCommand(uid, ...params)` to the view that owns the element. Without
    // a `renderEventListeners` command the package is not such a view: its elements are part of another view, for
    // example an editor widget, and its listeners run commands of that view.
    if (command === '' || command.startsWith(eventExpressionPrefix) || !packageCommandMap.methods.has(renderEventListenersMethod)) {
      return
    }
    if (command.includes('.')) {
      checkFullCommand(node, packageCommandMap)
      return
    }
    // The command ids of a view are the keys of its command map without their prefix.
    if (!hasMethod(packageCommandMap, command)) {
      report(node, packageCommandMap.methods)
    }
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
      const packageCommandMap = getPackageCommandMap()
      if (!packageCommandMap) {
        return
      }
      if (commandNode.value !== widgetCommand) {
        checkCommand(commandNode, packageCommandMap)
        return
      }
      // The editor runs the third parameter in the worker of the widget.
      const widgetCommandNode = params.elements[widgetCommandIndex]
      if (isStringLiteral(widgetCommandNode)) {
        checkFullCommand(widgetCommandNode, packageCommandMap)
      }
    },
  }
}
