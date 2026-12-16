import type { Rule, Scope, SourceCode } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow mutating view state parameters in place',
  },
  messages: {
    noStateMutation: 'Do not mutate view state (`{{text}}`); return a new state object instead, e.g. `{ ...state, x }`.',
  },
  type: 'problem',
}

const stateParameterNames = new Set(['newState', 'oldState', 'prevState', 'state'])

const mutatingArrayMethods = new Set(['copyWithin', 'fill', 'pop', 'push', 'reverse', 'shift', 'sort', 'splice', 'unshift'])

interface TypeNode {
  readonly type: string
  readonly typeArguments?: { readonly params: readonly TypeNode[] }
  readonly typeName?: { readonly name?: string; readonly right?: { readonly name: string }; readonly type: string }
}

interface AnnotatedIdentifier extends ESTree.Identifier {
  readonly typeAnnotation?: { readonly typeAnnotation: TypeNode }
}

interface LocalTypeDeclaration {
  readonly id: ESTree.Identifier
  readonly type: string
}

interface WrapperNode extends ESTree.BaseNode {
  readonly expression: ESTree.Expression
}

const getTypeName = (typeNode: TypeNode): string => {
  if (typeNode.type !== 'TSTypeReference' || !typeNode.typeName) {
    return ''
  }
  const { typeName } = typeNode
  if (typeName.type === 'Identifier') {
    return typeName.name ?? ''
  }
  if (typeName.type === 'TSQualifiedName' && typeName.right) {
    return typeName.right.name
  }
  return ''
}

const isStateType = (typeNode: TypeNode): boolean => {
  const name = getTypeName(typeNode)
  if (name === 'Readonly' && typeNode.typeArguments && typeNode.typeArguments.params.length === 1) {
    return isStateType(typeNode.typeArguments.params[0])
  }
  return name.endsWith('State')
}

const findVariable = (sourceCode: SourceCode, identifier: ESTree.Identifier): Scope.Variable | undefined => {
  let scope: Scope.Scope | null = sourceCode.getScope(identifier)
  while (scope) {
    const variable = scope.set.get(identifier.name)
    if (variable) {
      return variable
    }
    scope = scope.upper
  }
  return undefined
}

const getLocalTypeNames = (program: ESTree.Program): ReadonlySet<string> => {
  const names = new Set<string>()
  for (const statement of program.body) {
    const declaration = (statement.type === 'ExportNamedDeclaration' && statement.declaration
      ? statement.declaration
      : statement) as unknown as LocalTypeDeclaration
    if (declaration.type === 'TSInterfaceDeclaration' || declaration.type === 'TSTypeAliasDeclaration') {
      names.add(declaration.id.name)
    }
  }
  return names
}

const isStateParameter = (sourceCode: SourceCode, localTypeNames: ReadonlySet<string>, identifier: ESTree.Identifier): boolean => {
  const variable = findVariable(sourceCode, identifier)
  if (!variable || variable.defs.length !== 1) {
    return false
  }
  const [definition] = variable.defs
  if (definition.type !== 'Parameter') {
    return false
  }
  const { typeAnnotation } = definition.name as AnnotatedIdentifier
  if (typeAnnotation && localTypeNames.has(getTypeName(typeAnnotation.typeAnnotation))) {
    // Types declared in the same file, such as a scanner state, are helper objects, not view state.
    return false
  }
  if (stateParameterNames.has(identifier.name)) {
    return true
  }
  return Boolean(typeAnnotation && isStateType(typeAnnotation.typeAnnotation))
}

const unwrap = (node: ESTree.Node): ESTree.Node => {
  let current = node
  while (current.type === ('TSNonNullExpression' as string) || current.type === ('TSAsExpression' as string) || current.type === 'ChainExpression') {
    current = (current as unknown as WrapperNode).expression
  }
  return current
}

const getBaseIdentifier = (node: ESTree.Node): ESTree.Identifier | undefined => {
  let current = unwrap(node)
  while (current.type === 'MemberExpression') {
    current = unwrap(current.object)
  }
  return current.type === 'Identifier' ? current : undefined
}

const isStateMember = (sourceCode: SourceCode, localTypeNames: ReadonlySet<string>, node: ESTree.Node): boolean => {
  const target = unwrap(node)
  if (target.type !== 'MemberExpression') {
    return false
  }
  const base = getBaseIdentifier(target)
  return Boolean(base && isStateParameter(sourceCode, localTypeNames, base))
}

const isStateOrStateMember = (sourceCode: SourceCode, localTypeNames: ReadonlySet<string>, node: ESTree.Node): boolean => {
  const target = unwrap(node)
  if (target.type === 'Identifier') {
    return isStateParameter(sourceCode, localTypeNames, target)
  }
  return isStateMember(sourceCode, localTypeNames, target)
}

const getPropertyName = (node: ESTree.MemberExpression): string => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  if (node.property.type === 'Literal' && typeof node.property.value === 'string') {
    return node.property.value
  }
  return ''
}

const isObjectAssign = (callee: ESTree.Node): boolean => {
  return (
    callee.type === 'MemberExpression' &&
    callee.object.type === 'Identifier' &&
    callee.object.name === 'Object' &&
    getPropertyName(callee) === 'assign'
  )
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context
  const localTypeNames = getLocalTypeNames(sourceCode.ast)

  const report = (node: ESTree.Node, target: ESTree.Node): void => {
    context.report({
      data: {
        text: sourceCode.getText(target),
      },
      messageId: 'noStateMutation',
      node,
    })
  }

  return {
    AssignmentExpression(node: ESTree.AssignmentExpression): void {
      if (isStateMember(sourceCode, localTypeNames, node.left)) {
        report(node, node.left)
      }
    },
    CallExpression(node: ESTree.CallExpression): void {
      const callee = unwrap(node.callee)
      if (isObjectAssign(callee)) {
        if (node.arguments.length === 0) {
          return
        }
        const [first] = node.arguments
        if (first.type !== 'SpreadElement' && isStateOrStateMember(sourceCode, localTypeNames, first)) {
          report(node, first)
        }
        return
      }
      if (callee.type !== 'MemberExpression' || !mutatingArrayMethods.has(getPropertyName(callee))) {
        return
      }
      if (isStateMember(sourceCode, localTypeNames, callee.object)) {
        report(node, callee.object)
      }
    },
    UnaryExpression(node: ESTree.UnaryExpression): void {
      if (node.operator === 'delete' && isStateMember(sourceCode, localTypeNames, node.argument)) {
        report(node, node.argument)
      }
    },
    UpdateExpression(node: ESTree.UpdateExpression): void {
      if (isStateMember(sourceCode, localTypeNames, node.argument)) {
        report(node, node.argument)
      }
    },
  }
}
