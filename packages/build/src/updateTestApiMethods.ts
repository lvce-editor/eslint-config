// Regenerates packages/plugin-e2e/src/rules/test-api-methods.ts from a published @lvce-editor/test-worker version.
// Usage: node packages/build/src/updateTestApiMethods.ts [version]   (defaults to "latest")
import { execa } from 'execa'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ts from 'typescript'
import { root } from './root.js'

interface TestApiMethod {
  readonly commandId: string
  readonly hasRest: boolean
  readonly method: string
  readonly namespace: string
  readonly parameterCount: number
  readonly returnsResult: boolean
}

// A function that sends `prefix + arguments[commandIndex]` to the renderer worker and forwards the arguments after it.
interface CommandHelper {
  readonly commandIndex: number
  readonly prefix: string
}

// A function that invokes exactly one command id, forwarding all of its parameters in order.
interface PassThrough {
  readonly commandId: string
  readonly hasRest: boolean
  readonly parameterCount: number
  readonly returnsResult: boolean
}

type FunctionLike = ts.ArrowFunction | ts.FunctionDeclaration | ts.FunctionExpression | ts.MethodDeclaration

const printWidth = 150

const outputPath = join(root, 'packages', 'plugin-e2e', 'src', 'rules', 'test-api-methods.ts')

// Command ids that other e2e rules already rewrite or forbid.
const excludedCommandIds = new Set(['ExtensionHost.executeCommand', 'Preferences.update', 'Timeout.sleep', 'Workspace.setPath'])

const isFunctionLike = (node: ts.Node | undefined): node is FunctionLike => {
  return (
    node !== undefined &&
    (ts.isArrowFunction(node) || ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isMethodDeclaration(node))
  )
}

const collectTopLevel = (
  sourceFile: ts.SourceFile,
): { readonly functions: Map<string, FunctionLike>; readonly objects: Map<string, ts.ObjectLiteralExpression> } => {
  const functions = new Map<string, FunctionLike>()
  const objects = new Map<string, ts.ObjectLiteralExpression>()
  for (const statement of sourceFile.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      functions.set(statement.name.text, statement)
    }
    if (!ts.isVariableStatement(statement)) {
      continue
    }
    for (const { initializer, name } of statement.declarationList.declarations) {
      if (!ts.isIdentifier(name) || !initializer) {
        continue
      }
      if (isFunctionLike(initializer)) {
        functions.set(name.text, initializer)
      } else if (ts.isObjectLiteralExpression(initializer)) {
        objects.set(name.text, initializer)
      }
    }
  }
  return { functions, objects }
}

const getPropertyName = (name: ts.PropertyName): string | undefined => {
  return ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : undefined
}

// Resolves an object literal property to the function implementing it.
const getPropertyFunction = (property: ts.ObjectLiteralElementLike, functions: ReadonlyMap<string, FunctionLike>): FunctionLike | undefined => {
  if (ts.isShorthandPropertyAssignment(property)) {
    return functions.get(property.name.text)
  }
  if (ts.isMethodDeclaration(property)) {
    return property
  }
  if (ts.isPropertyAssignment(property)) {
    if (ts.isIdentifier(property.initializer)) {
      return functions.get(property.initializer.text)
    }
    if (isFunctionLike(property.initializer)) {
      return property.initializer
    }
  }
  return undefined
}

// Plain identifier parameters without defaults; only the last may be a rest parameter.
const getSimpleParameters = (node: FunctionLike): readonly { readonly isRest: boolean; readonly name: string }[] | undefined => {
  const parameters: { readonly isRest: boolean; readonly name: string }[] = []
  for (const parameter of node.parameters) {
    if (!ts.isIdentifier(parameter.name) || parameter.initializer || parameter.questionToken) {
      return undefined
    }
    parameters.push({ isRest: Boolean(parameter.dotDotDotToken), name: parameter.name.text })
  }
  return parameters
}

// The single call a function body consists of: `return call`, `await call` or an expression body.
// `returnsResult` tells whether the function passes the call's result on.
const getOnlyCall = (node: FunctionLike): { readonly call: ts.CallExpression; readonly returnsResult: boolean } | undefined => {
  const { body } = node
  if (!body) {
    return undefined
  }
  let expression: ts.Expression | undefined
  let returnsResult = true
  if (ts.isBlock(body)) {
    const [statement] = body.statements
    if (body.statements.length !== 1 || !statement) {
      return undefined
    }
    if (ts.isReturnStatement(statement)) {
      expression = statement.expression
    } else if (ts.isExpressionStatement(statement)) {
      expression = statement.expression
      returnsResult = false
    } else {
      return undefined
    }
  } else {
    expression = body
  }
  if (expression && ts.isAwaitExpression(expression)) {
    expression = expression.expression
  }
  return expression && ts.isCallExpression(expression) ? { call: expression, returnsResult } : undefined
}

// Whether `forwarded` passes `parameters` on unchanged and in order.
const forwardsParameters = (
  forwarded: readonly ts.Expression[],
  parameters: readonly { readonly isRest: boolean; readonly name: string }[],
): boolean => {
  if (forwarded.length !== parameters.length) {
    return false
  }
  return parameters.every((parameter, index) => {
    const argument = forwarded[index]
    if (parameter.isRest !== ts.isSpreadElement(argument)) {
      return false
    }
    const expression = ts.isSpreadElement(argument) ? argument.expression : argument
    return ts.isIdentifier(expression) && expression.text === parameter.name
  })
}

const getStaticText = (node: ts.Expression | undefined): string | undefined => {
  return node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : undefined
}

// `Command.execute` is the reference: the helper it forwards to is the renderer worker invoke.
const getBaseHelper = (
  objects: ReadonlyMap<string, ts.ObjectLiteralExpression>,
  functions: ReadonlyMap<string, FunctionLike>,
): readonly [string, CommandHelper] => {
  const execute = objects.get('Command')?.properties.find((property) => property.name && getPropertyName(property.name) === 'execute')
  const executeFunction = execute && getPropertyFunction(execute, functions)
  const call = executeFunction && getOnlyCall(executeFunction)?.call
  const parameters = executeFunction && getSimpleParameters(executeFunction)
  if (!call || !parameters || !ts.isIdentifier(call.expression) || !forwardsParameters(call.arguments, parameters)) {
    throw new Error('Could not find the function behind Command.execute')
  }
  return [call.expression.text, { commandIndex: 0, prefix: '' }]
}

// Functions like `(rpcId, commandId, ...args) => invoke(commandId, ...args)` that route a command id to the renderer worker,
// possibly through another such helper and possibly adding a fixed prefix (`Outline.${commandId}`).
const collectCommandHelpers = (
  functions: ReadonlyMap<string, FunctionLike>,
  base: readonly [string, CommandHelper],
): ReadonlyMap<string, CommandHelper> => {
  const helpers = new Map<string, CommandHelper>([base])
  let changed = true
  while (changed) {
    changed = false
    for (const [name, node] of functions) {
      const parameters = getSimpleParameters(node)
      const rest = parameters?.at(-1)
      if (helpers.has(name) || !parameters || !rest?.isRest || !node.body) {
        continue
      }
      const visit = (child: ts.Node): CommandHelper | undefined => {
        if (ts.isCallExpression(child) && ts.isIdentifier(child.expression)) {
          const helper = helpers.get(child.expression.text)
          const commandArgument = helper && child.arguments[helper.commandIndex]
          const restArgument = helper && child.arguments[helper.commandIndex + 1]
          if (
            helper &&
            commandArgument &&
            restArgument &&
            child.arguments.length === helper.commandIndex + 2 &&
            ts.isSpreadElement(restArgument) &&
            ts.isIdentifier(restArgument.expression) &&
            restArgument.expression.text === rest.name
          ) {
            let prefix: string | undefined
            let commandName: ts.Expression | undefined
            if (ts.isIdentifier(commandArgument)) {
              prefix = ''
              commandName = commandArgument
            } else if (ts.isTemplateExpression(commandArgument) && commandArgument.templateSpans.length === 1) {
              const [span] = commandArgument.templateSpans
              if (span.literal.text === '') {
                prefix = commandArgument.head.text
                commandName = span.expression
              }
            }
            const commandIndex =
              commandName && ts.isIdentifier(commandName) ? parameters.findIndex((parameter) => parameter.name === commandName.text) : -1
            if (prefix !== undefined && commandIndex !== -1 && commandIndex !== parameters.length - 1) {
              return { commandIndex, prefix: helper.prefix + prefix }
            }
          }
        }
        return ts.forEachChild(child, visit)
      }
      const helper = visit(node.body)
      if (helper) {
        helpers.set(name, helper)
        changed = true
      }
    }
  }
  return helpers
}

const getPassThrough = (
  node: FunctionLike,
  helpers: ReadonlyMap<string, CommandHelper>,
  passThroughs: ReadonlyMap<string, PassThrough>,
): PassThrough | undefined => {
  const parameters = getSimpleParameters(node)
  const onlyCall = getOnlyCall(node)
  const callee = onlyCall?.call.expression
  if (!parameters || !onlyCall || !callee || !ts.isIdentifier(callee)) {
    return undefined
  }
  const { call, returnsResult } = onlyCall
  const hasRest = parameters.at(-1)?.isRest ?? false
  const parameterCount = parameters.length - (hasRest ? 1 : 0)
  const helper = helpers.get(callee.text)
  if (helper) {
    const leading = call.arguments.slice(0, helper.commandIndex)
    const commandId = getStaticText(call.arguments[helper.commandIndex])
    if (commandId === undefined || !leading.every((argument) => getStaticText(argument) !== undefined)) {
      return undefined
    }
    if (!forwardsParameters(call.arguments.slice(helper.commandIndex + 1), parameters)) {
      return undefined
    }
    return { commandId: helper.prefix + commandId, hasRest, parameterCount, returnsResult }
  }
  const target = passThroughs.get(callee.text)
  if (target && target.hasRest === hasRest && target.parameterCount === parameterCount && forwardsParameters(call.arguments, parameters)) {
    return { commandId: target.commandId, hasRest, parameterCount, returnsResult: returnsResult && target.returnsResult }
  }
  return undefined
}

const collectPassThroughs = (
  functions: ReadonlyMap<string, FunctionLike>,
  helpers: ReadonlyMap<string, CommandHelper>,
): ReadonlyMap<string, PassThrough> => {
  const passThroughs = new Map<string, PassThrough>()
  let changed = true
  while (changed) {
    changed = false
    for (const [name, node] of functions) {
      if (passThroughs.has(name)) {
        continue
      }
      const passThrough = getPassThrough(node, helpers, passThroughs)
      if (passThrough) {
        passThroughs.set(name, passThrough)
        changed = true
      }
    }
  }
  return passThroughs
}

// Namespace name -> the object literals whose methods it exposes, from the object returned by createApi.
const getNamespaces = (
  functions: ReadonlyMap<string, FunctionLike>,
  objects: ReadonlyMap<string, ts.ObjectLiteralExpression>,
): ReadonlyMap<string, readonly ts.ObjectLiteralExpression[]> => {
  const createApi = functions.get('createApi')
  const call = createApi?.body && ts.isBlock(createApi.body) ? createApi.body.statements.at(0) : undefined
  const api = call && ts.isReturnStatement(call) ? call.expression : undefined
  if (!api || !ts.isObjectLiteralExpression(api)) {
    throw new Error('Could not find the object returned by createApi')
  }
  const namespaces = new Map<string, readonly ts.ObjectLiteralExpression[]>()
  for (const property of api.properties) {
    const name = property.name && getPropertyName(property.name)
    if (!name) {
      continue
    }
    if (ts.isShorthandPropertyAssignment(property)) {
      const object = objects.get(name)
      if (object) {
        namespaces.set(name, [object])
      }
    } else if (ts.isPropertyAssignment(property) && ts.isIdentifier(property.initializer)) {
      const object = objects.get(property.initializer.text)
      if (object) {
        namespaces.set(name, [object])
      }
    } else if (ts.isPropertyAssignment(property) && ts.isObjectLiteralExpression(property.initializer)) {
      const parts: ts.ObjectLiteralExpression[] = [property.initializer]
      for (const element of property.initializer.properties) {
        const spread = ts.isSpreadAssignment(element) && ts.isIdentifier(element.expression) ? objects.get(element.expression.text) : undefined
        if (spread) {
          parts.unshift(spread)
        }
      }
      namespaces.set(name, parts)
    }
  }
  return namespaces
}

// Namespace name -> method names declared on it in the published typings.
const getTypedMethods = (source: string): ReadonlyMap<string, ReadonlySet<string>> => {
  const sourceFile = ts.createSourceFile('api.d.ts', source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS)
  const interfaces = new Map<string, ts.InterfaceDeclaration>()
  for (const statement of sourceFile.statements) {
    if (ts.isInterfaceDeclaration(statement)) {
      interfaces.set(statement.name.text, statement)
    }
  }
  const testApi = interfaces.get('TestApi')
  if (!testApi) {
    throw new Error('Could not find the TestApi interface')
  }
  const typed = new Map<string, ReadonlySet<string>>()
  for (const member of testApi.members) {
    const name = member.name && getPropertyName(member.name)
    const type = ts.isPropertySignature(member) && member.type && ts.isTypeReferenceNode(member.type) ? member.type.typeName : undefined
    const declaration = type && ts.isIdentifier(type) ? interfaces.get(type.text) : undefined
    if (!name || !declaration) {
      continue
    }
    const methods = new Set<string>()
    for (const method of declaration.members) {
      const methodName = method.name && getPropertyName(method.name)
      if (methodName) {
        methods.add(methodName)
      }
    }
    typed.set(name, methods)
  }
  return typed
}

// Several methods for one command: prefer the namespace named like the command, then the method named like it.
const pickMethod = (commandId: string, candidates: readonly TestApiMethod[]): TestApiMethod | undefined => {
  const [prefix, ...rest] = commandId.split('.')
  const suffix = rest.join('.')
  let remaining = candidates
  for (const matches of [
    (candidate: TestApiMethod): boolean => candidate.namespace === prefix,
    (candidate: TestApiMethod): boolean => candidate.method === suffix,
  ]) {
    const filtered = remaining.filter(matches)
    if (filtered.length > 0) {
      remaining = filtered
    }
  }
  return remaining.length === 1 ? remaining[0] : undefined
}

const collectMethods = (mainSource: string, typingsSource: string): readonly TestApiMethod[] => {
  const sourceFile = ts.createSourceFile('testWorkerMain.js', mainSource, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS)
  const { functions, objects } = collectTopLevel(sourceFile)
  const helpers = collectCommandHelpers(functions, getBaseHelper(objects, functions))
  const passThroughs = collectPassThroughs(functions, helpers)
  const typedMethods = getTypedMethods(typingsSource)
  const candidates = new Map<string, TestApiMethod[]>()
  for (const [namespace, parts] of getNamespaces(functions, objects)) {
    if (namespace === 'Command') {
      continue
    }
    for (const part of parts) {
      for (const property of part.properties) {
        const method = property.name && getPropertyName(property.name)
        const implementation = getPropertyFunction(property, functions)
        if (!method || !implementation || !typedMethods.get(namespace)?.has(method)) {
          continue
        }
        const passThrough =
          (ts.isShorthandPropertyAssignment(property) ? passThroughs.get(method) : undefined) ??
          (ts.isPropertyAssignment(property) && ts.isIdentifier(property.initializer) ? passThroughs.get(property.initializer.text) : undefined) ??
          getPassThrough(implementation, helpers, passThroughs)
        if (!passThrough || excludedCommandIds.has(passThrough.commandId)) {
          continue
        }
        const entry: TestApiMethod = { ...passThrough, method, namespace }
        candidates.set(passThrough.commandId, [...(candidates.get(passThrough.commandId) ?? []), entry])
      }
    }
  }
  const methods: TestApiMethod[] = []
  for (const [commandId, entries] of candidates) {
    const picked = pickMethod(commandId, entries)
    if (picked) {
      methods.push(picked)
    }
  }
  return methods.sort((a, b) => a.commandId.localeCompare(b.commandId, 'en'))
}

const downloadPackage = async (version: string): Promise<{ readonly directory: string; readonly packageDirectory: string }> => {
  const directory = await mkdtemp(join(tmpdir(), 'test-worker-'))
  const { stdout } = await execa('npm', ['pack', `@lvce-editor/test-worker@${version}`, '--silent'], { cwd: directory })
  const tarball = stdout.trim().split('\n').at(-1) ?? ''
  await execa('tar', ['-xzf', tarball], { cwd: directory })
  return { directory, packageDirectory: join(directory, 'package') }
}

const renderOutput = (version: string, methods: readonly TestApiMethod[]): string => {
  const lines = [
    `// Generated by packages/build/src/updateTestApiMethods.ts from @lvce-editor/test-worker@${version}. Do not edit.`,
    '// Command ids are copied verbatim from the test worker, typos included.',
    '// cspell:disable',
    '',
    'export interface TestApiMethod {',
    '  readonly hasRest: boolean',
    '  readonly method: string',
    '  readonly namespace: string',
    '  readonly parameterCount: number',
    '  // false when the method drops the command result, so only calls whose result is unused can switch to it',
    '  readonly returnsResult: boolean',
    '}',
    '',
    `export const testWorkerVersion = '${version}'`,
    '',
    '// Command id -> the test API method that invokes exactly that command, forwarding its parameters unchanged.',
    'export const testApiMethods: Readonly<Record<string, TestApiMethod>> = {',
  ]
  for (const { commandId, hasRest, method, namespace, parameterCount, returnsResult } of methods) {
    const fields = [
      `hasRest: ${hasRest}`,
      `method: '${method}'`,
      `namespace: '${namespace}'`,
      `parameterCount: ${parameterCount}`,
      `returnsResult: ${returnsResult}`,
    ]
    const line = `  '${commandId}': { ${fields.join(', ')} },`
    // Same layout as prettier: one line when it fits the print width, else one field per line.
    if (line.length <= printWidth) {
      lines.push(line)
    } else {
      lines.push(`  '${commandId}': {`, ...fields.map((field) => `    ${field},`), '  },')
    }
  }
  lines.push('}', '')
  return lines.join('\n')
}

const main = async (): Promise<void> => {
  const requestedVersion = process.argv[2] ?? 'latest'
  const { directory, packageDirectory } = await downloadPackage(requestedVersion)
  try {
    const packageJson = JSON.parse(await readFile(join(packageDirectory, 'package.json'), 'utf8')) as { readonly version: string }
    const mainSource = await readFile(join(packageDirectory, 'dist', 'testWorkerMain.js'), 'utf8')
    const typingsSource = await readFile(join(packageDirectory, 'dist', 'api.d.ts'), 'utf8')
    const methods = collectMethods(mainSource, typingsSource)
    await writeFile(outputPath, renderOutput(packageJson.version, methods))
    console.info(`Wrote ${methods.length} test API methods from @lvce-editor/test-worker@${packageJson.version} to ${outputPath}`)
  } finally {
    await rm(directory, { force: true, recursive: true })
  }
}

await main()
