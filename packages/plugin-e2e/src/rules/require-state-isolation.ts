import type { Rule, Scope } from 'eslint'
import type * as ESTree from 'estree'
import { isFunctionNode, type FunctionNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require module-level view state registries to be cleared between unit tests that write to them',
  },
  messages: {
    requireStateIsolation:
      "`{{name}}` is written in several tests without being cleared between them. Clear it in `beforeEach`/`afterEach` so tests don't depend on each other.",
  },
  type: 'problem',
}

const registryNamePattern = /^[A-Z]\w*States?$/

const writeMethods = new Set(['add', 'register', 'set'])

// In a beforeEach/afterEach hook, any call like `X.clear()`, `X.remove(id)`, `X.setAll({})` or `X.set(0, defaultState, defaultState)`
// puts the registry back into a known state. Only reads like `X.get(uid)` don't.
const readMethodPattern = /^(get|has|is|wrap)/

const testClearMethods = new Set(['clear', 'reset'])

const testNames = new Set(['it', 'test'])

const describeNames = new Set(['describe'])

const resetHookNames = new Set(['afterEach', 'beforeEach'])

const setupHookNames = new Set(['afterAll', 'afterEach', 'beforeAll', 'beforeEach'])

// Returns the base name of a test framework call: `test`, `test.only`, `test.each(...)` and `test.only.each(...)` all give `test`.
const getBaseName = (callee: ESTree.Node): string | undefined => {
  if (callee.type === 'Identifier') {
    return callee.name
  }
  if (callee.type === 'MemberExpression' && !callee.computed) {
    return getBaseName(callee.object)
  }
  if (callee.type === 'CallExpression') {
    return getBaseName(callee.callee)
  }
  return undefined
}

const getCallback = (node: ESTree.CallExpression): FunctionNode | undefined => {
  for (let index = node.arguments.length - 1; index >= 0; index--) {
    const argument = node.arguments[index]
    if (isFunctionNode(argument)) {
      return argument
    }
  }
  return undefined
}

const getMemberCall = (node: ESTree.CallExpression): { readonly method: string; readonly object: string } | undefined => {
  const { callee } = node
  if (callee.type === 'MemberExpression' && !callee.computed && callee.object.type === 'Identifier' && callee.property.type === 'Identifier') {
    return { method: callee.property.name, object: callee.object.name }
  }
  return undefined
}

const getRootName = (node: ESTree.Node): string | undefined => {
  if (node.type === 'Identifier') {
    return node.name
  }
  if (node.type === 'MemberExpression') {
    return getRootName(node.object)
  }
  return undefined
}

const isResetModulesCall = (node: ESTree.CallExpression): boolean => {
  const call = getMemberCall(node)
  return call !== undefined && (call.object === 'jest' || call.object === 'vi') && call.method === 'resetModules'
}

// Registries are modules imported by the test file; a local variable named `states` is created fresh per test.
const isImportedName = (scope: Scope.Scope, name: string): boolean => {
  let current: Scope.Scope | null = scope
  while (current) {
    const variable = current.set.get(name)
    if (variable) {
      return variable.defs.some((def) => def.type === 'ImportBinding')
    }
    current = current.upper
  }
  return false
}

const getFunctionName = (node: FunctionNode): string | undefined => {
  if (node.type === 'FunctionDeclaration') {
    return node.id.name
  }
  const { parent } = node as FunctionNode & Rule.NodeParentExtension
  if (parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier') {
    return parent.id.name
  }
  return undefined
}

interface Write {
  readonly name: string
  readonly node: ESTree.CallExpression
  // The test callback containing the write, or undefined for module or describe level writes.
  readonly test: FunctionNode | undefined
}

interface Hook {
  // The describe callback or program the hook is registered in.
  readonly container: ESTree.Node
  readonly names: ReadonlySet<string>
  readonly resetsModules: boolean
}

interface Clear {
  readonly name: string
  readonly node: ESTree.CallExpression
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context
  const testCallbacks = new Set<ESTree.Node>()
  const describeCallbacks = new Set<ESTree.Node>()
  const hookCallbacks = new Set<ESTree.Node>()
  const writes: Write[] = []
  const hooks = new Map<ESTree.Node, { container: ESTree.Node; names: Set<string>; resetsModules: boolean }>()
  const clears: Clear[] = []
  const helperWrites = new Map<string, Set<string>>()
  const helperCalls: { readonly name: string; readonly node: ESTree.CallExpression; readonly test: FunctionNode }[] = []

  const getContainer = (ancestors: readonly ESTree.Node[]): ESTree.Node => {
    for (let index = ancestors.length - 1; index >= 0; index--) {
      const ancestor = ancestors[index]
      if (isFunctionNode(ancestor) || ancestor.type === 'Program') {
        return ancestor
      }
    }
    return sourceCode.ast
  }

  const isClearedInTest = (name: string, write: Write): boolean => {
    return clears.some(
      (clear) =>
        clear.name === name &&
        clear.node.range !== undefined &&
        write.node.range !== undefined &&
        clear.node.range[0] < write.node.range[0] &&
        sourceCode.getAncestors(clear.node).includes(write.test as ESTree.Node),
    )
  }

  return {
    AssignmentExpression(node: ESTree.AssignmentExpression): void {
      // `XStates.state.instances = Object.create(null)` in a hook resets the registry as well.
      const name = node.left.type === 'MemberExpression' ? getRootName(node.left.object) : undefined
      if (name === undefined) {
        return
      }
      const ancestors = sourceCode.getAncestors(node)
      for (let index = ancestors.length - 1; index >= 0; index--) {
        const hook = hooks.get(ancestors[index])
        if (hook) {
          hook.names.add(name)
          return
        }
      }
    },
    CallExpression(node: ESTree.CallExpression): void {
      const baseName = getBaseName(node.callee)
      if (baseName !== undefined) {
        const callback = getCallback(node)
        if (callback) {
          if (testNames.has(baseName)) {
            testCallbacks.add(callback)
          } else if (describeNames.has(baseName)) {
            describeCallbacks.add(callback)
          } else if (setupHookNames.has(baseName) && node.callee.type === 'Identifier') {
            hookCallbacks.add(callback)
            if (resetHookNames.has(baseName)) {
              hooks.set(callback, { container: getContainer(sourceCode.getAncestors(node)), names: new Set(), resetsModules: false })
            }
          }
        }
      }

      const ancestors = sourceCode.getAncestors(node)
      let enclosingTest: FunctionNode | undefined
      let enclosingHook: ESTree.Node | undefined
      let innermostFunction: FunctionNode | undefined
      for (let index = ancestors.length - 1; index >= 0; index--) {
        const ancestor = ancestors[index]
        if (testCallbacks.has(ancestor)) {
          enclosingTest = ancestor as FunctionNode
          break
        }
        if (hookCallbacks.has(ancestor)) {
          enclosingHook = ancestor
          break
        }
        if (describeCallbacks.has(ancestor)) {
          break
        }
        if (!innermostFunction && isFunctionNode(ancestor)) {
          innermostFunction = ancestor
        }
      }

      if (enclosingHook) {
        const hook = hooks.get(enclosingHook)
        if (hook) {
          if (isResetModulesCall(node)) {
            hook.resetsModules = true
          }
          const call = getMemberCall(node)
          if (call && !readMethodPattern.test(call.method)) {
            hook.names.add(call.object)
          }
        }
        return
      }

      if (enclosingTest && node.callee.type === 'Identifier') {
        helperCalls.push({ name: node.callee.name, node, test: enclosingTest })
      }

      const call = getMemberCall(node)
      if (!call || !registryNamePattern.test(call.object)) {
        return
      }
      if (enclosingTest && testClearMethods.has(call.method)) {
        clears.push({ name: call.object, node })
        return
      }
      // `State.set(value)` replaces the whole state, so it can't leave entries of an earlier test behind.
      if (!writeMethods.has(call.method) || (call.method === 'set' && node.arguments.length < 2)) {
        return
      }
      if (!isImportedName(sourceCode.getScope(node), call.object)) {
        return
      }
      if (!enclosingTest && innermostFunction) {
        // A helper like `const setup = () => { XStates.set(...) }` writes to the registry in each test that calls it.
        const helperName = getFunctionName(innermostFunction)
        if (helperName !== undefined) {
          const names = helperWrites.get(helperName) ?? new Set<string>()
          names.add(call.object)
          helperWrites.set(helperName, names)
        }
        return
      }
      writes.push({ name: call.object, node, test: enclosingTest })
    },
    'Program:exit'(): void {
      const hookList: readonly Hook[] = hooks.values().toArray()
      for (const helperCall of helperCalls) {
        const names = helperWrites.get(helperCall.name) ?? []
        for (const name of names) {
          writes.push({ name, node: helperCall.node, test: helperCall.test })
        }
      }
      const sortedWrites = writes.toSorted((a, b) => (a.node.range?.[0] ?? 0) - (b.node.range?.[0] ?? 0))
      const writesByName = Map.groupBy(sortedWrites, (write) => write.name)

      const isResetByHook = (name: string, test: FunctionNode): boolean => {
        const ancestors = new Set<ESTree.Node>(sourceCode.getAncestors(test))
        return hookList.some((hook) => ancestors.has(hook.container) && (hook.resetsModules || hook.names.has(name)))
      }

      for (const [name, list] of writesByName) {
        const hasModuleLevelWrite = list.some((write) => write.test === undefined)
        const firstWriteByTest = new Map<FunctionNode, Write>()
        for (const write of list) {
          if (write.test && !firstWriteByTest.has(write.test)) {
            firstWriteByTest.set(write.test, write)
          }
        }
        if (firstWriteByTest.size + (hasModuleLevelWrite ? 1 : 0) < 2) {
          continue
        }
        let isFirst = !hasModuleLevelWrite
        for (const [test, write] of firstWriteByTest) {
          if (isFirst) {
            isFirst = false
            continue
          }
          if (isResetByHook(name, test) || isClearedInTest(name, write)) {
            continue
          }
          context.report({
            data: { name },
            messageId: 'requireStateIsolation',
            node: write.node,
          })
        }
      }
    },
  }
}
