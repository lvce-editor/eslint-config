import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow typing view state parameters as `any`',
  },
  hasSuggestions: true,
  messages: {
    noAnySavedState:
      '`{{name}}: any` turns off type checking for persisted data, which is untrusted. Type it as `unknown` and narrow it before reading from it.',
    noAnyState: "`{{name}}: any` turns off type checking for every use of the view state in this function. Use the view's state type instead.",
    useUnknown: 'Change the type to `unknown`.',
  },
  type: 'suggestion',
}

const stateParameterNames = new Set(['editor', 'newEditor', 'newState', 'oldEditor', 'oldState', 'prevState', 'state'])

const savedStateParameterNames = new Set(['savedState'])

interface TypeNode extends ESTree.BaseNode {
  readonly type: string
  readonly typeArguments?: { readonly params: readonly TypeNode[] }
  readonly typeName?: { readonly name?: string; readonly type: string }
  readonly types?: readonly TypeNode[]
}

interface AnnotatedIdentifier extends ESTree.Identifier {
  readonly typeAnnotation?: { readonly typeAnnotation: TypeNode }
}

type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.FunctionDeclaration | ESTree.FunctionExpression

// `any`, `Readonly<any>` and unions such as `any | undefined` are all `any` to the compiler.
const isAnyType = (typeNode: TypeNode): boolean => {
  if (typeNode.type === 'TSAnyKeyword') {
    return true
  }
  if (typeNode.type === 'TSUnionType' && typeNode.types) {
    return typeNode.types.some(isAnyType)
  }
  if (
    typeNode.type === 'TSTypeReference' &&
    typeNode.typeName?.type === 'Identifier' &&
    typeNode.typeName.name === 'Readonly' &&
    typeNode.typeArguments?.params.length === 1
  ) {
    return isAnyType(typeNode.typeArguments.params[0])
  }
  return false
}

const getIdentifier = (parameter: ESTree.Pattern): AnnotatedIdentifier | undefined => {
  if (parameter.type === 'Identifier') {
    return parameter
  }
  if (parameter.type === 'AssignmentPattern' && parameter.left.type === 'Identifier') {
    return parameter.left
  }
  return undefined
}

// `editors.map((editor: any) => ...)` and `states.forEach((state: any) => ...)` name an item of
// a list, which is not necessarily the state of a view.
const isInlineCallback = (node: FunctionNode & Rule.NodeParentExtension): boolean => {
  const { parent } = node
  return (parent.type === 'CallExpression' || parent.type === 'NewExpression') && (parent.arguments as readonly ESTree.Node[]).includes(node)
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const check = (node: FunctionNode & Rule.NodeParentExtension): void => {
    if (isInlineCallback(node)) {
      return
    }
    for (const parameter of node.params) {
      const identifier = getIdentifier(parameter)
      const typeNode = identifier?.typeAnnotation?.typeAnnotation
      if (!identifier || !typeNode || !isAnyType(typeNode)) {
        continue
      }
      const { name } = identifier
      if (savedStateParameterNames.has(name)) {
        context.report({
          data: { name },
          messageId: 'noAnySavedState',
          node: typeNode,
          suggest: [
            {
              fix: (fixer): Rule.Fix => fixer.replaceText(typeNode, 'unknown'),
              messageId: 'useUnknown',
            },
          ],
        })
      } else if (stateParameterNames.has(name)) {
        context.report({
          data: { name },
          messageId: 'noAnyState',
          node: typeNode,
        })
      }
    }
  }
  return {
    ArrowFunctionExpression: check,
    FunctionDeclaration: check,
    FunctionExpression: check,
  }
}
