import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import type { FunctionNode } from './ast.ts'
import { getChildNodes, getStaticString, isFunctionNode, isNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require asserting the count of a locator list before interacting with one of its nth items',
  },
  messages: {
    requireCountBeforeNthInteraction:
      'Assert the count of `{{base}}` (e.g. `toHaveCount`) before interacting with `.nth({{index}})`, so the list has finished rendering.',
  },
  schema: [
    {
      additionalProperties: false,
      properties: {
        checkAssertions: {
          type: 'boolean',
        },
      },
      type: 'object',
    },
  ],
  type: 'problem',
}

interface ListLocator {
  readonly key: string
  readonly kind: 'list'
}

interface NthLocator {
  readonly base: string
  readonly baseKey: string
  readonly index: string
  readonly key: string
  readonly kind: 'nth'
}

const interactionMethods = new Set(['click', 'dblclick', 'dispatchEvent', 'fill', 'hover', 'press', 'type'])

// A passing assertion on the item, such as toBeVisible, means the list has at least index + 1 items.
// These matchers pass when the item does not exist, so they do not.
const nonExistenceMatchers = new Set(['toBeHidden', 'toHaveCount'])

// Matchers that only check that the item exists. With checkAssertions, other matchers check what is at the index
// before the list has finished rendering, so they need a count assertion too.
const existenceMatchers = new Set(['toBeFocused', 'toBeVisible'])

const wrapperExpressionTypes = new Set(['AwaitExpression', 'ChainExpression', 'TSAsExpression', 'TSNonNullExpression', 'TSSatisfiesExpression'])

const unwrapExpression = (node: ESTree.Node | null | undefined): ESTree.Node | undefined => {
  let current: unknown = node
  while (isNode(current) && wrapperExpressionTypes.has(current.type)) {
    const record = current as unknown as { readonly argument?: unknown; readonly expression?: unknown }
    current = current.type === 'AwaitExpression' ? record.argument : record.expression
  }
  return isNode(current) ? current : undefined
}

const getTestFunction = (node: ESTree.ExportNamedDeclaration): FunctionNode | undefined => {
  const { declaration } = node
  if (declaration?.type === 'FunctionDeclaration') {
    return declaration.id.name === 'test' ? declaration : undefined
  }
  if (declaration?.type !== 'VariableDeclaration') {
    return undefined
  }
  for (const declarator of declaration.declarations) {
    if (declarator.id.type === 'Identifier' && declarator.id.name === 'test') {
      const init = unwrapExpression(declarator.init)
      return isFunctionNode(init) ? init : undefined
    }
  }
  return undefined
}

const getMethodName = (callee: ESTree.Node): string | undefined => {
  if (callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier') {
    return callee.property.name
  }
  return undefined
}

// Returns the subject of expect(subject).matcher(...), or undefined for negated or other calls.
const getExpectSubject = (node: ESTree.CallExpression): ESTree.Node | undefined => {
  const { callee } = node
  if (callee.type !== 'MemberExpression') {
    return undefined
  }
  const expectCall = unwrapExpression(callee.object)
  if (expectCall?.type !== 'CallExpression' || expectCall.callee.type !== 'Identifier' || expectCall.callee.name !== 'expect') {
    return undefined
  }
  const subject = expectCall.arguments.at(0)
  return subject && subject.type !== 'SpreadElement' ? subject : undefined
}

const isTestApiObject = (node: ESTree.Node): boolean => {
  return node.type === 'Identifier' && /^[A-Z]/.test(node.name)
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context
  const { visitorKeys } = sourceCode
  const [options] = context.options as [{ readonly checkAssertions?: boolean }?]
  const checkAssertions = options?.checkAssertions === true

  const checkTest = (testFunction: FunctionNode): void => {
    const variables = new Map<string, ListLocator | NthLocator>()
    const countedBases = new Set<string>()
    const checkedItems = new Set<string>()

    const resolve = (rawNode: ESTree.Node | null | undefined): ListLocator | NthLocator | undefined => {
      const node = unwrapExpression(rawNode)
      if (!node) {
        return undefined
      }
      if (node.type === 'Identifier') {
        return variables.get(node.name)
      }
      if (node.type !== 'CallExpression') {
        return undefined
      }
      const { callee } = node
      if (callee.type === 'Identifier') {
        if (callee.name !== 'Locator') {
          return undefined
        }
        const selector = getStaticString(node.arguments[0])
        return { key: selector === undefined ? `source:${sourceCode.getText(node)}` : `selector:${selector}`, kind: 'list' }
      }
      const methodName = getMethodName(callee)
      if (methodName === undefined || callee.type !== 'MemberExpression') {
        return undefined
      }
      const parent = resolve(callee.object)
      if (methodName === 'nth') {
        const indexNode = node.arguments.at(0)
        if (!indexNode || parent?.kind === 'nth') {
          return parent
        }
        const baseKey = parent?.key ?? `source:${sourceCode.getText(callee.object)}`
        const index = sourceCode.getText(indexNode)
        return { base: sourceCode.getText(callee.object), baseKey, index, key: `${baseKey}#${index}`, kind: 'nth' }
      }
      if (methodName === 'locator') {
        if (parent?.kind === 'nth') {
          return parent
        }
        const selector = getStaticString(node.arguments[0])
        if (parent && selector !== undefined) {
          return { key: `${parent.key} >> ${selector}`, kind: 'list' }
        }
        return { key: `source:${sourceCode.getText(node)}`, kind: 'list' }
      }
      return undefined
    }

    const checkUse = (item: NthLocator, node: ESTree.Node): void => {
      if (countedBases.has(item.baseKey) || checkedItems.has(item.key)) {
        return
      }
      checkedItems.add(item.key)
      context.report({
        data: {
          base: item.base,
          index: item.index,
        },
        messageId: 'requireCountBeforeNthInteraction',
        node,
      })
    }

    const handleCall = (node: ESTree.CallExpression): void => {
      const methodName = getMethodName(node.callee)
      if (methodName === undefined || node.callee.type !== 'MemberExpression') {
        return
      }
      const subject = getExpectSubject(node)
      if (subject) {
        const info = resolve(subject)
        if (!info) {
          return
        }
        if (methodName === 'toHaveCount') {
          countedBases.add(info.key)
        } else if (info.kind === 'nth' && !nonExistenceMatchers.has(methodName)) {
          if (checkAssertions && !existenceMatchers.has(methodName)) {
            checkUse(info, subject)
          }
          checkedItems.add(info.key)
        }
        return
      }
      if (interactionMethods.has(methodName)) {
        const info = resolve(node.callee.object)
        if (info?.kind === 'nth') {
          checkUse(info, node.callee.object)
        }
        return
      }
      if (isTestApiObject(node.callee.object)) {
        // Command.execute('TestFrameWork.checkConditionError', matcher, locator, ...) asserts on the locator.
        const isAssertion = getStaticString(node.arguments[0])?.startsWith('TestFrameWork.checkCondition') === true
        for (const argument of node.arguments) {
          if (argument.type === 'SpreadElement') {
            continue
          }
          const info = resolve(argument)
          if (info?.kind !== 'nth') {
            continue
          }
          if (isAssertion) {
            checkedItems.add(info.key)
          } else {
            checkUse(info, argument)
          }
        }
      }
    }

    const visit = (node: ESTree.Node): void => {
      if (node.type === 'CallExpression') {
        handleCall(node)
      }
      for (const child of getChildNodes(node, visitorKeys)) {
        visit(child)
      }
      if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier') {
        const info = resolve(node.init)
        if (info) {
          variables.set(node.id.name, info)
        }
      }
    }

    visit(testFunction.body)
  }

  return {
    ExportNamedDeclaration(node: ESTree.ExportNamedDeclaration): void {
      const testFunction = getTestFunction(node)
      if (testFunction) {
        checkTest(testFunction)
      }
    },
  }
}
