import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import {
  getStaticPropertyName,
  getVirtualDomElementName,
  hasProperty,
  isIdentifierNode,
  isMemberExpressionNode,
  isObjectExpressionNode,
  isPropertyNode,
  isVirtualDomNode,
  type ObjectExpressionNode,
  type PropertyNode,
} from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow ARIA props that are only present conditionally in virtual-dom nodes',
  },
  messages: {
    noConditionalAriaAttribute:
      'Always set `{{name}}` instead of adding it through a conditional spread. When the prop is dropped the renderer does not remove the `{{attribute}}` attribute, so the stale value stays on the element.',
  },
  type: 'problem',
}

// The renderer maps these props to their attribute name when they are removed
// (removedAttributeProps in VirtualDomElementProp.ts), so dropping them works.
// Every other camelCase aria prop is removed with removeAttribute('ariaXyz'), which matches nothing.
const correctlyRemovedAriaProps = new Set(['ariaActivedescendant', 'ariaControls', 'ariaDescribedBy', 'ariaInvalid', 'ariaLabelledBy', 'ariaOwns'])

// Same helper shapes as virtual-dom/no-element-helper: element(type, ...) and node(type, ...).
const treeHelperNames = new Set(['element', 'node'])

const isAffectedAriaProp = (name: string): boolean => {
  return /^aria[A-Z]/.test(name) && !correctlyRemovedAriaProps.has(name)
}

const getAttributeName = (name: string): string => {
  return `aria-${name.slice('aria'.length).toLowerCase()}`
}

const isNodeType = <Type extends string>(node: unknown, type: Type): node is ESTree.Node & { type: Type } => {
  return typeof node === 'object' && node !== null && 'type' in node && node.type === type
}

interface ConditionalBranch {
  readonly node: unknown
  readonly tests: readonly ESTree.Node[]
}

const getBranches = (node: unknown, tests: readonly ESTree.Node[]): readonly ConditionalBranch[] => {
  if (isNodeType(node, 'LogicalExpression')) {
    return [...getBranches(node.left, tests), ...getBranches(node.right, [...tests, node.left])]
  }
  if (isNodeType(node, 'ConditionalExpression')) {
    return [...getBranches(node.consequent, [...tests, node.test]), ...getBranches(node.alternate, [...tests, node.test])]
  }
  return [{ node, tests }]
}

// Collects what a conditional spread argument can evaluate to, with the conditions leading there:
// `cond && {…}`, `cond ? {…} : {}`, `cond ? {…} : other && {…}`.
// Returns undefined when the argument is not conditional.
const getConditionalBranches = (argument: unknown): readonly ConditionalBranch[] | undefined => {
  if (isNodeType(argument, 'LogicalExpression') || isNodeType(argument, 'ConditionalExpression')) {
    return getBranches(argument, [])
  }
  return undefined
}

const isNullish = (node: ESTree.Node): boolean => {
  return (isNodeType(node, 'Identifier') && node.name === 'undefined') || (isNodeType(node, 'Literal') && node.value === null)
}

const getHelperName = (callee: unknown): string | undefined => {
  if (isIdentifierNode(callee)) {
    return callee.name
  }
  if (isMemberExpressionNode(callee) && !callee.computed && isIdentifierNode(callee.property)) {
    return callee.property.name
  }
  return undefined
}

const isTreeHelperCall = (node: ESTree.CallExpression): boolean => {
  const name = getHelperName(node.callee)
  return Boolean(name && treeHelperNames.has(name) && getVirtualDomElementName(node.arguments[0]))
}

const getAffectedAriaProperties = (node: ObjectExpressionNode): readonly PropertyNode[] => {
  return node.properties.filter((property): property is PropertyNode => {
    if (!isPropertyNode(property)) {
      return false
    }
    const name = getStaticPropertyName(property)
    return Boolean(name && isAffectedAriaProp(name))
  })
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context

  // `value && { ariaLabel: value }`, `value !== undefined && { ariaPressed: value }` and
  // `typeof value === 'boolean' && { ariaExpanded: value }` forward an optional argument of a
  // node helper. Whether the prop exists is normally fixed per call site, so these are not reported.
  const isPresenceCheck = (test: ESTree.Node, value: string): boolean => {
    const isValue = (node: ESTree.Node): boolean => sourceCode.getText(node) === value
    if (isValue(test)) {
      return true
    }
    if (!isNodeType(test, 'BinaryExpression')) {
      return false
    }
    const { left, operator, right } = test
    if (operator === '!==' || operator === '!=') {
      return (isValue(left) && isNullish(right)) || (isValue(right) && isNullish(left))
    }
    if (operator === '===' || operator === '==') {
      return isNodeType(left, 'UnaryExpression') && left.operator === 'typeof' && isValue(left.argument)
    }
    return false
  }

  const checkProps = (node: ObjectExpressionNode): void => {
    for (const property of node.properties) {
      if (!isNodeType(property, 'SpreadElement')) {
        continue
      }
      const branches = getConditionalBranches(property.argument)
      if (!branches) {
        continue
      }
      for (const branch of branches) {
        if (!isObjectExpressionNode(branch.node)) {
          continue
        }
        for (const ariaProperty of getAffectedAriaProperties(branch.node)) {
          const name = getStaticPropertyName(ariaProperty) as string
          // Never dropped: set unconditionally next to the spread, or set in every branch,
          // for example `cond ? { ariaExpanded: true } : { ariaExpanded: false }`.
          const isAlwaysSet =
            hasProperty(node, name) || branches.every((other) => isObjectExpressionNode(other.node) && hasProperty(other.node, name))
          if (isAlwaysSet) {
            continue
          }
          const value = sourceCode.getText(ariaProperty.value as ESTree.Node)
          if (branch.tests.some((test) => isPresenceCheck(test, value))) {
            continue
          }
          context.report({
            data: {
              attribute: getAttributeName(name),
              name,
            },
            messageId: 'noConditionalAriaAttribute',
            node: ariaProperty as unknown as ESTree.Node,
          })
        }
      }
    }
  }

  return {
    CallExpression(node: ESTree.CallExpression): void {
      if (!isTreeHelperCall(node)) {
        return
      }
      for (const argument of node.arguments.slice(1)) {
        if (isObjectExpressionNode(argument) && !isVirtualDomNode(argument)) {
          checkProps(argument)
        }
      }
    },
    ObjectExpression(node: ESTree.ObjectExpression): void {
      if (isVirtualDomNode(node)) {
        checkProps(node)
      }
    },
  }
}
