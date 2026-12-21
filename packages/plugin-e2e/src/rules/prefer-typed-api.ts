import type { Rule, Scope, SourceCode } from 'eslint'
import type * as ESTree from 'estree'
import { getStaticString, isFunctionNode, type FunctionNode } from './ast.ts'
import { isMissingFromInstalledApi, type TypeServices } from './installed-test-api.ts'
import { testApiMethods, type TestApiMethod } from './test-api-methods.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Prefer the typed e2e test API over Command.execute with a command id string',
  },
  fixable: 'code',
  messages: {
    preferTypedApi: "Use `{{namespace}}.{{method}}(...)` instead of `Command.execute('{{commandId}}')`.",
  },
  type: 'suggestion',
}

type CommandExecuteCall = ESTree.SimpleCallExpression & { callee: ESTree.MemberExpression & { property: ESTree.Identifier } }

interface Destructured {
  readonly functionNode: FunctionNode
  readonly pattern: ESTree.ObjectPattern
}

interface PatternReplacement {
  readonly range: [number, number]
  readonly text: string
}

type ParentedNode = ESTree.Node & { readonly parent?: ParentedNode }

const isCommandObject = (node: ESTree.Node): boolean => {
  return (
    (node.type === 'Identifier' && node.name === 'Command') ||
    (node.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier' && node.property.name === 'Command')
  )
}

const isCommandExecute = (node: ESTree.CallExpression): node is CommandExecuteCall => {
  const { callee } = node
  return (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.property.type === 'Identifier' &&
    callee.property.name === 'execute' &&
    isCommandObject(callee.object)
  )
}

const getTestApiMethod = (commandId: string | undefined): TestApiMethod | undefined => {
  return commandId !== undefined && Object.hasOwn(testApiMethods, commandId) ? testApiMethods[commandId] : undefined
}

const isArgumentCountCompatible = (args: readonly (ESTree.Expression | ESTree.SpreadElement)[], method: TestApiMethod): boolean => {
  const spreadIndex = args.findIndex((argument) => argument.type === 'SpreadElement')
  if (spreadIndex !== -1) {
    // A spread can only feed the rest parameter.
    return method.hasRest && spreadIndex >= method.parameterCount
  }
  return method.hasRest ? args.length >= method.parameterCount : args.length === method.parameterCount
}

// Whether the call's value is used, as opposed to `Command.execute(...)` or `await Command.execute(...)` as a statement.
const isResultUsed = (node: ESTree.CallExpression): boolean => {
  let current = node as ParentedNode
  if (current.parent?.type === 'AwaitExpression') {
    current = current.parent
  }
  return current.parent?.type !== 'ExpressionStatement'
}

const findVariable = (scope: Scope.Scope, name: string): Scope.Variable | undefined => {
  let current: Scope.Scope | null = scope
  while (current) {
    const variable = current.set.get(name)
    if (variable) {
      return variable
    }
    current = current.upper
  }
  return undefined
}

const getFirstParameterPattern = (functionNode: FunctionNode): ESTree.ObjectPattern | undefined => {
  const parameter = functionNode.params.at(0)
  const pattern = parameter?.type === 'AssignmentPattern' ? parameter.left : parameter
  return pattern?.type === 'ObjectPattern' ? pattern : undefined
}

// The function whose first parameter is an object pattern with `variable` as a plain shorthand property.
const getDestructured = (variable: Scope.Variable | undefined): Destructured | undefined => {
  const [definition] = variable?.defs ?? []
  if (variable?.defs.length !== 1 || definition.type !== 'Parameter' || !isFunctionNode(definition.node)) {
    return undefined
  }
  const property = (definition.name as ParentedNode).parent
  const pattern = getFirstParameterPattern(definition.node)
  if (!pattern || property?.type !== 'Property' || !property.shorthand || property.value !== definition.name || property.parent !== pattern) {
    return undefined
  }
  return { functionNode: definition.node, pattern }
}

const getEnclosingPattern = (node: ESTree.Node, sourceCode: SourceCode): Destructured | undefined => {
  const ancestors = sourceCode.getAncestors(node)
  for (let index = ancestors.length - 1; index >= 0; index--) {
    const ancestor = ancestors[index]
    if (isFunctionNode(ancestor)) {
      const pattern = getFirstParameterPattern(ancestor)
      return pattern ? { functionNode: ancestor, pattern } : undefined
    }
  }
  return undefined
}

const getSimpleNames = (pattern: ESTree.ObjectPattern): string[] | undefined => {
  const names: string[] = []
  for (const property of pattern.properties) {
    if (property.type !== 'Property' || !property.shorthand || property.value.type !== 'Identifier') {
      return undefined
    }
    names.push(property.value.name)
  }
  return names
}

const compareNames = (a: string, b: string): number => {
  return a.localeCompare(b, 'en', { sensitivity: 'base' })
}

// Rewrites the properties of `pattern`, keeping its single-line or one-per-line layout.
const getPatternReplacement = (pattern: ESTree.ObjectPattern, names: readonly string[], sourceCode: SourceCode): PatternReplacement | undefined => {
  const openBrace = sourceCode.getFirstToken(pattern)
  const lastProperty = pattern.properties.at(-1)
  const afterLast = lastProperty ? sourceCode.getTokenAfter(lastProperty) : undefined
  const hasTrailingComma = afterLast?.value === ','
  const closeBrace = lastProperty
    ? sourceCode.getTokenAfter(lastProperty, { filter: (token) => token.value === '}' })
    : sourceCode.getTokenAfter(openBrace!)
  if (openBrace?.value !== '{' || closeBrace?.value !== '}' || sourceCode.getCommentsInside(pattern).length > 0) {
    return undefined
  }
  const firstProperty = pattern.properties.at(0)
  const isMultiline = firstProperty !== undefined && firstProperty.loc!.start.line !== openBrace.loc.start.line
  let text: string
  if (isMultiline) {
    const indent = ' '.repeat(firstProperty.loc!.start.column)
    const closeIndent = ' '.repeat(closeBrace.loc.start.column)
    const lines = names.map((name) => indent + name + ',')
    text = `{\n${lines.join('\n')}\n${closeIndent}}`
    if (!hasTrailingComma) {
      text = text.replace(/,(\n[^\n]*)$/, '$1')
    }
  } else {
    text = `{ ${names.join(', ')} }`
  }
  return { range: [openBrace.range[0], closeBrace.range[1]], text }
}

interface Candidate {
  readonly args: readonly (ESTree.Expression | ESTree.SpreadElement)[]
  readonly commandId: string
  readonly method: TestApiMethod
  readonly node: CommandExecuteCall
}

// How an unqualified `Command.execute(...)` call can be rewritten.
interface Plan {
  readonly candidate: Candidate
  readonly commandVariable: Scope.Variable | undefined
  // Whether the namespace has to be added to the destructured parameter.
  readonly needsNamespace: boolean
  readonly target: Destructured
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context
  const services: TypeServices | undefined = sourceCode.parserServices
  const candidates: Candidate[] = []

  const report = (candidate: Candidate, fixable: boolean, patternChange?: PatternReplacement): void => {
    const { args, commandId, method, node } = candidate
    const { object } = node.callee
    const qualifier = object.type === 'MemberExpression' ? `${sourceCode.getText(object.object)}.` : ''
    context.report({
      data: { commandId, method: method.method, namespace: method.namespace },
      fix: fixable
        ? (fixer): Rule.Fix[] => {
            const callee = `${qualifier}${method.namespace}.${method.method}(`
            const firstArgument = args.at(0)
            const fixes = [
              firstArgument
                ? fixer.replaceTextRange([node.range![0], firstArgument.range![0]], callee)
                : fixer.replaceTextRange([node.range![0], node.range![1]], `${callee})`),
            ]
            if (patternChange) {
              fixes.push(fixer.replaceTextRange(patternChange.range, patternChange.text))
            }
            return fixes
          }
        : null,
      messageId: 'preferTypedApi',
      node,
    })
  }

  const getPlan = (candidate: Candidate): Plan | undefined => {
    const { method, node } = candidate
    const scope = sourceCode.getScope(node)
    const namespaceVariable = findVariable(scope, method.namespace)
    const commandVariable = findVariable(scope, 'Command')
    if (namespaceVariable) {
      const target = getDestructured(namespaceVariable)
      return target ? { candidate, commandVariable, needsNamespace: false, target } : undefined
    }
    const target = getDestructured(commandVariable) ?? (commandVariable ? undefined : getEnclosingPattern(node, sourceCode))
    // Adding the parameter must not shadow an outer binding of the same name used elsewhere in the function.
    if (!target || sourceCode.getScope(target.functionNode).through.some((reference) => reference.identifier.name === method.namespace)) {
      return undefined
    }
    return { candidate, commandVariable, needsNamespace: true, target }
  }

  // Reports every call whose namespace is (or would be) destructured from `pattern`; the first fixable call also rewrites the parameter list.
  const reportPattern = (pattern: ESTree.ObjectPattern, plans: readonly Plan[]): void => {
    const names = getSimpleNames(pattern)
    const editable = names !== undefined && getPatternReplacement(pattern, names, sourceCode) !== undefined
    const fixable = new Set(plans.filter((plan) => editable || !plan.needsNamespace).map((plan) => plan.candidate.node))
    let patternChange: PatternReplacement | undefined
    if (names && editable) {
      const commandVariable = plans.at(0)?.commandVariable
      // Drop `Command` once every use of it is rewritten.
      const removeCommand =
        commandVariable !== undefined &&
        getDestructured(commandVariable)?.pattern === pattern &&
        commandVariable.references.every((reference) => {
          const call = (reference.identifier as ParentedNode).parent?.parent
          return call?.type === 'CallExpression' && fixable.has(call as CommandExecuteCall)
        })
      const nextNames = names.filter((name) => !removeCommand || name !== 'Command')
      for (const plan of plans) {
        const { namespace } = plan.candidate.method
        if (!plan.needsNamespace || nextNames.includes(namespace)) {
          continue
        }
        const insertIndex = nextNames.findIndex((name) => compareNames(name, namespace) > 0)
        nextNames.splice(insertIndex === -1 ? nextNames.length : insertIndex, 0, namespace)
      }
      if (nextNames.join(',') !== names.join(',')) {
        patternChange = getPatternReplacement(pattern, nextNames, sourceCode)
      }
    }
    for (const plan of plans) {
      const { node } = plan.candidate
      const isFirstFixable = patternChange !== undefined && fixable.has(node)
      report(plan.candidate, fixable.has(node), isFirstFixable ? patternChange : undefined)
      if (isFirstFixable) {
        patternChange = undefined
      }
    }
  }

  return {
    CallExpression(node: ESTree.CallExpression): void {
      if (!isCommandExecute(node) || node.optional) {
        return
      }
      const commandId = getStaticString(node.arguments[0])
      const method = getTestApiMethod(commandId)
      const args = node.arguments.slice(1)
      if (!method || commandId === undefined || !isArgumentCountCompatible(args, method)) {
        return
      }
      const resultUsed = isResultUsed(node)
      if (resultUsed && !method.returnsResult) {
        return
      }
      // A project that pins an older test API version may not have the method that the table lists.
      if (isMissingFromInstalledApi(services, { command: node.callee.object, method, node, resultUsed })) {
        return
      }
      candidates.push({ args, commandId, method, node })
    },
    'Program:exit'(): void {
      const plansByPattern = new Map<ESTree.ObjectPattern, Plan[]>()
      for (const candidate of candidates) {
        if (candidate.node.callee.object.type === 'MemberExpression') {
          report(candidate, true)
          continue
        }
        const plan = getPlan(candidate)
        if (!plan) {
          report(candidate, false)
          continue
        }
        const plans = plansByPattern.get(plan.target.pattern) ?? []
        plans.push(plan)
        plansByPattern.set(plan.target.pattern, plans)
      }
      for (const [pattern, plans] of plansByPattern) {
        reportPattern(pattern, plans)
      }
    },
  }
}
