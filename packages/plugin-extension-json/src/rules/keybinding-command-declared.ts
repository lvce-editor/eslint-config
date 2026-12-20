import type { AnyNode, DocumentNode } from '@humanwhocodes/momoa'
import type { Rule } from 'eslint'
import { findMember, isArrayNode, isStringNode } from './ast.ts'

interface Options {
  readonly allow?: readonly string[]
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require extension keybindings to call commands declared in the same extension manifest',
  },
  messages: {
    undeclaredCommand: 'extension keybinding command "{{command}}" must be declared in commands',
  },
  schema: [
    {
      additionalProperties: false,
      properties: {
        allow: {
          items: {
            type: 'string',
          },
          type: 'array',
          uniqueItems: true,
        },
      },
      type: 'object',
    },
  ],
  type: 'problem' as const,
}

const getDeclaredCommands = (commands: AnyNode | undefined): Set<string> => {
  const declared = new Set<string>()
  if (!isArrayNode(commands)) {
    return declared
  }
  for (const element of commands.elements) {
    const id = findMember(element.value, 'id')
    if (id && isStringNode(id.value)) {
      declared.add(id.value.value)
    }
  }
  return declared
}

export const create = (context: Rule.RuleContext): { readonly Document: (node: DocumentNode) => void } => {
  const [options = {}] = context.options as readonly Options[]
  const allowed = new Set(options.allow)
  return {
    Document(node: DocumentNode): void {
      const keybindings = findMember(node.body, 'keybindings')
      if (!keybindings || !isArrayNode(keybindings.value)) {
        return
      }
      const declared = getDeclaredCommands(findMember(node.body, 'commands')?.value)
      for (const element of keybindings.value.elements) {
        const command = findMember(element.value, 'command')
        // Keybindings without a string command are reported by valid-keybindings.
        if (!command || !isStringNode(command.value)) {
          continue
        }
        const id = command.value.value
        if (declared.has(id) || allowed.has(id)) {
          continue
        }
        context.report({
          data: {
            command: id,
          },
          loc: command.value.loc,
          messageId: 'undeclaredCommand',
        })
      }
    },
  }
}
