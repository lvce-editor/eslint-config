import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import type { FunctionNode } from './ast.ts'
import { getChildNodes, getStaticString, isFunctionNode, isNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require fixture files, extensions and settings to be set up before the workspace or files are opened in E2E tests',
  },
  messages: {
    extensionAfterOpen: 'Add extensions before opening the workspace or files, so they are active when content loads.',
    settingsAfterOpen: 'Update settings before `{{open}}`, so the editor is created with them instead of being reconfigured afterwards.',
    writeAfterOpen: 'Create test files before opening the workspace; writing them after `{{open}}` races with the initial load.',
  },
  type: 'problem',
}

type CallKind = 'action' | 'assertion' | 'extension' | 'neutral' | 'openFile' | 'openWorkspace' | 'refresh' | 'settings' | 'write'

interface ClassifiedCall {
  readonly kind: CallKind
  readonly label: string
  readonly node: ESTree.Node
}

const wrapperExpressionTypes = new Set(['TSAsExpression', 'TSNonNullExpression', 'TSSatisfiesExpression'])

const writeMethods = new Set(['mkdir', 'setFiles', 'writeFile', 'writeJson'])

const extensionMethods = new Set(['addNodeExtension', 'addWebExtension'])

const assertionNamePattern = /^(?:assert|expect|should|verify|waitFor)(?:$|[A-Z_])/

// Calls that only read state or build locators; they neither change the app nor check it.
const neutralNamePattern = /^(?:get|read|exists|stat|is|has|nth|first|last|locator|Locator)(?:$|[A-Z_])/

const locatorActionNames = new Set(['click', 'dblclick', 'fill', 'focus', 'hover', 'press', 'type'])

const unwrapExpression = (node: ESTree.Node | null | undefined): ESTree.Node | undefined => {
  let current: unknown = node
  while (isNode(current) && wrapperExpressionTypes.has(current.type)) {
    current = (current as unknown as { readonly expression: unknown }).expression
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

const getPropertyName = (node: ESTree.MemberExpression): string | undefined => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  if (node.computed && node.property.type === 'Literal' && typeof node.property.value === 'string') {
    return node.property.value
  }
  return undefined
}

const isApiNamespace = (name: string): boolean => {
  return /^[A-Z]/.test(name)
}

const setupKinds = new Set<CallKind>(['extension', 'neutral', 'settings', 'write'])

const loopTypes = new Set(['DoWhileStatement', 'ForInStatement', 'ForOfStatement', 'ForStatement', 'WhileStatement'])

// Classifies Command.execute('Editor.waitForDiagnostics') and similar by the method part of the command id.
const classifyCommand = (node: ESTree.CallExpression, label: string): ClassifiedCall => {
  const commandId = getStaticString(node.arguments[0])
  const commandMethod = commandId?.slice(commandId.lastIndexOf('.') + 1)
  if (commandMethod !== undefined && assertionNamePattern.test(commandMethod)) {
    return { kind: 'assertion', label, node }
  }
  if (commandMethod !== undefined && neutralNamePattern.test(commandMethod)) {
    return { kind: 'neutral', label, node }
  }
  return { kind: 'action', label, node }
}

const classifyCall = (node: ESTree.CallExpression): ClassifiedCall => {
  const callee = unwrapExpression(node.callee)
  if (callee?.type === 'Identifier') {
    const kind: CallKind = assertionNamePattern.test(callee.name) ? 'assertion' : 'neutral'
    return { kind, label: callee.name, node }
  }
  if (callee?.type !== 'MemberExpression') {
    return { kind: 'neutral', label: '', node }
  }
  const method = getPropertyName(callee)
  if (method === undefined) {
    return { kind: 'neutral', label: '', node }
  }
  const object = unwrapExpression(callee.object)
  const objectName = object?.type === 'Identifier' ? object.name : undefined
  const label = objectName === undefined ? method : `${objectName}.${method}`
  if (/refresh/i.test(method) || (objectName === 'Explorer' && method.startsWith('handleFileWatcherEvent'))) {
    return { kind: 'refresh', label, node }
  }
  if (assertionNamePattern.test(method)) {
    return { kind: 'assertion', label, node }
  }
  if (objectName === 'Workspace' && (method === 'setUri' || method === 'setPath')) {
    return { kind: 'openWorkspace', label, node }
  }
  if (objectName === 'Main' && method === 'openUri') {
    return { kind: 'openFile', label, node }
  }
  if (objectName === 'FileSystem' && writeMethods.has(method)) {
    return { kind: 'write', label, node }
  }
  if (objectName === 'Extension' && extensionMethods.has(method)) {
    return { kind: 'extension', label, node }
  }
  if (objectName === 'Settings' && method === 'update') {
    return { kind: 'settings', label, node }
  }
  if (objectName === 'Command' && (method === 'execute' || method === 'executeExtensionCommand')) {
    return classifyCommand(node, label)
  }
  if (neutralNamePattern.test(method)) {
    return { kind: 'neutral', label, node }
  }
  if ((objectName !== undefined && isApiNamespace(objectName)) || locatorActionNames.has(method)) {
    return { kind: 'action', label, node }
  }
  return { kind: 'neutral', label, node }
}

// A setup call that is directly followed by an assertion, before any other action, is the action under test.
const isFollowedByAssertion = (calls: readonly ClassifiedCall[], index: number, kind: CallKind): boolean => {
  const following = calls.slice(index + 1)
  for (const call of following) {
    if (call.kind === 'assertion') {
      return true
    }
    if (call.kind !== kind && call.kind !== 'neutral') {
      return false
    }
  }
  return false
}

const isRefreshedLater = (calls: readonly ClassifiedCall[], index: number): boolean => {
  return calls.slice(index + 1).some((call) => call.kind === 'refresh')
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { visitorKeys } = context.sourceCode

  // Collects the calls of the test body in evaluation order, without entering nested functions.
  const collectCalls = (node: ESTree.Node, calls: ClassifiedCall[]): void => {
    if (isFunctionNode(node)) {
      return
    }
    if (loopTypes.has(node.type)) {
      const loopCalls: ClassifiedCall[] = []
      for (const child of getChildNodes(node, visitorKeys)) {
        collectCalls(child, loopCalls)
      }
      // From the second iteration on, setup in the loop body runs after the actions of the previous
      // iteration, such as a per-cycle Main.openUri, so the loop starts a new phase.
      if (loopCalls.some((call) => !setupKinds.has(call.kind))) {
        calls.push({ kind: 'action', label: '', node })
      }
      calls.push(...loopCalls)
      return
    }
    for (const child of getChildNodes(node, visitorKeys)) {
      collectCalls(child, calls)
    }
    if (node.type === 'CallExpression') {
      calls.push(classifyCall(node))
    } else if (node.type === 'ThrowStatement') {
      // An explicit throw, such as if (!text.includes(expected)) throw new Error(...), is a manual assertion.
      calls.push({ kind: 'assertion', label: '', node })
    }
  }

  const checkTest = (testFunction: FunctionNode): void => {
    const calls: ClassifiedCall[] = []
    collectCalls(testFunction.body, calls)
    let openWorkspace: ClassifiedCall | undefined
    let openFile: ClassifiedCall | undefined
    // Setup calls are only reported while nothing but other setup has happened since the last open, so they
    // could simply move above it. Setup after an action or assertion belongs to a later phase of the test.
    let inSetupWindow = false
    const report = (call: ClassifiedCall, open: ClassifiedCall, messageId: string): void => {
      context.report({ data: { open: open.label }, messageId, node: call.node })
    }
    for (const [index, call] of calls.entries()) {
      const { kind } = call
      if (kind === 'openWorkspace') {
        openWorkspace = call
        inSetupWindow = true
      } else if (kind === 'openFile') {
        openFile = call
        inSetupWindow = true
      } else if (!setupKinds.has(kind)) {
        inSetupWindow = false
      } else if (!inSetupWindow || isFollowedByAssertion(calls, index, kind)) {
        // Not reported.
      } else if (kind === 'extension') {
        const open = openFile ?? openWorkspace
        if (open) {
          report(call, open, 'extensionAfterOpen')
        }
      } else if (kind === 'settings' && openFile) {
        report(call, openFile, 'settingsAfterOpen')
      } else if (kind === 'write' && openWorkspace && !isRefreshedLater(calls, index)) {
        report(call, openWorkspace, 'writeAfterOpen')
      }
    }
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
