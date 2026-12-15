import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow module-level collections that store entries per view uid without ever removing them',
  },
  messages: {
    noUnclearedModuleState:
      '`{{name}}` stores entries per uid but never removes them; delete the entry when the view is disposed to avoid leaking memory.',
  },
  schema: [],
  type: 'problem',
}

const typeWrapperTypes = new Set(['TSAsExpression', 'TSNonNullExpression', 'TSSatisfiesExpression', 'TSTypeAssertion'])

const unwrap = (node: ESTree.Node): ESTree.Node => {
  let current = node
  while (typeWrapperTypes.has(current.type)) {
    current = (current as unknown as { expression: ESTree.Node }).expression
  }
  return current
}

const isCollectionInitializer = (init: ESTree.Node): boolean => {
  const node = unwrap(init)
  if (node.type === 'NewExpression') {
    return node.callee.type === 'Identifier' && (node.callee.name === 'Map' || node.callee.name === 'Set')
  }
  if (node.type === 'ObjectExpression') {
    return node.properties.length === 0
  }
  if (node.type === 'CallExpression') {
    const { callee } = node
    return (
      callee.type === 'MemberExpression' &&
      !callee.computed &&
      callee.object.type === 'Identifier' &&
      callee.object.name === 'Object' &&
      callee.property.type === 'Identifier' &&
      callee.property.name === 'create' &&
      node.arguments.length === 1 &&
      node.arguments[0].type === 'Literal' &&
      node.arguments[0].value === null
    )
  }
  return false
}

const isUidName = (name: string): boolean => {
  return name === 'uid' || name.endsWith('Uid')
}

const isUidKey = (key: ESTree.Node): boolean => {
  const node = unwrap(key)
  if (node.type === 'Identifier') {
    return isUidName(node.name)
  }
  if (node.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier') {
    return isUidName(node.property.name)
  }
  return false
}

const getPropertyName = (node: ESTree.MemberExpression): string => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  return ''
}

const getParent = (node: ESTree.Node): ESTree.Node | null => {
  return (node as Rule.Node).parent
}

// Returns the outermost expression that still evaluates to the collection,
// skipping TypeScript-only wrappers such as `x!` or `x as Map<...>`.
const getValueNode = (identifier: ESTree.Node): ESTree.Node => {
  let current = identifier
  let parent = getParent(current)
  while (parent && typeWrapperTypes.has(parent.type)) {
    current = parent
    parent = getParent(current)
  }
  return current
}

interface Usage {
  readonly cleared: boolean
  readonly escapes: boolean
  readonly uidKeyed: boolean
}

const classifyReference = (reference: Scope.Reference): Usage => {
  const none: Usage = { cleared: false, escapes: false, uidKeyed: false }
  if (reference.init) {
    return none
  }
  if (reference.isWrite()) {
    return { ...none, cleared: true }
  }
  const node = getValueNode(reference.identifier as ESTree.Identifier)
  const parent = getParent(node)
  if (!parent) {
    return none
  }
  if ((parent.type === 'CallExpression' || parent.type === 'NewExpression') && parent.arguments.includes(node as ESTree.Expression)) {
    return { ...none, escapes: true }
  }
  if (parent.type === 'ExportSpecifier' || parent.type === 'ExportDefaultDeclaration') {
    return { ...none, escapes: true }
  }
  if (parent.type !== 'MemberExpression' || parent.object !== node) {
    return none
  }
  const member = parent
  const memberParent = getParent(member)
  if (!memberParent) {
    return none
  }
  if (member.computed) {
    if (memberParent.type === 'UnaryExpression' && memberParent.operator === 'delete') {
      return { ...none, cleared: true }
    }
    if (memberParent.type === 'AssignmentExpression' && memberParent.left === member) {
      return { ...none, uidKeyed: isUidKey(member.property) }
    }
    return none
  }
  if (memberParent.type !== 'CallExpression' || memberParent.callee !== member) {
    return none
  }
  const method = getPropertyName(member)
  if (method === 'delete' || method === 'clear') {
    return { ...none, cleared: true }
  }
  if ((method === 'set' || method === 'add') && memberParent.arguments.length > 0) {
    return { ...none, uidKeyed: isUidKey(memberParent.arguments[0]) }
  }
  return none
}

const isExportedDeclaration = (declarator: ESTree.VariableDeclarator): boolean => {
  const declaration = getParent(declarator)
  return declaration !== null && getParent(declaration)?.type === 'ExportNamedDeclaration'
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    'Program:exit'(program: ESTree.Program): void {
      const moduleScope = context.sourceCode.getScope(program)
      const scope = moduleScope.childScopes.find((child) => child.type === 'module') ?? moduleScope
      for (const variable of scope.variables) {
        const definition = variable.defs[0]
        if (variable.defs.length !== 1 || definition.type !== 'Variable') {
          continue
        }
        const declarator = definition.node
        if (
          declarator.id.type !== 'Identifier' ||
          !declarator.init ||
          !isCollectionInitializer(declarator.init) ||
          isExportedDeclaration(declarator)
        ) {
          continue
        }
        let cleared = false
        let escapes = false
        let uidKeyed = false
        for (const reference of variable.references) {
          const usage = classifyReference(reference)
          cleared ||= usage.cleared
          escapes ||= usage.escapes
          uidKeyed ||= usage.uidKeyed
        }
        if (!uidKeyed || cleared || escapes) {
          continue
        }
        context.report({
          data: { name: variable.name },
          messageId: 'noUnclearedModuleState',
          node: declarator,
        })
      }
    },
  }
}
