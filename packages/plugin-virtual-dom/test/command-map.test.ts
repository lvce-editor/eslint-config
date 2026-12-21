import { deepEqual, equal, ok } from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { getClosestMatch, getCommandMap, normalizePrefix } from '../src/rules/command-map.ts'

// cspell:ignore Exprssion

const getFixtureFilename = (fixture: string): string => {
  return fileURLToPath(new URL(`../fixtures/command-map/${fixture}/src/parts/GetKeyBindings/GetKeyBindings.ts`, import.meta.url))
}

const getMethods = (filename: string): readonly string[] | undefined => {
  const commandMap = getCommandMap(filename)
  return commandMap ? [...commandMap.methods] : undefined
}

void test('reads commands, methods and normalized prefixes of the command map of a package', () => {
  const commandMap = getCommandMap(getFixtureFilename('view'))
  ok(commandMap)
  deepEqual(
    [...commandMap.prefixes],
    ['Extensions', 'Initialize', 'SearchExtensions', 'SourceControl'].map((prefix) => normalizePrefix(prefix)),
  )
  equal(commandMap.prefixes.has(normalizePrefix('Source Control')), true)
  equal(commandMap.commands.has('SourceControl.acceptInput'), true)
  equal(commandMap.methods.has('acceptInput'), true)
  equal(commandMap.methods.has('SourceControl.acceptInput'), false)
})

void test('follows spreads of object literals of the same file', () => {
  deepEqual(getMethods(getFixtureFilename('spread-local')), ['create', 'focusNext', 'handleClick', 'renderEventListeners', 'show'])
})

void test('does not resolve command maps with imported spreads, computed keys, re-exports or keys added at runtime', () => {
  equal(getCommandMap(getFixtureFilename('spread-imported')), undefined)
  equal(getCommandMap(getFixtureFilename('computed-key')), undefined)
  equal(getCommandMap(getFixtureFilename('re-export')), undefined)
  equal(getCommandMap(getFixtureFilename('mutated')), undefined)
  equal(getCommandMap(getFixtureFilename('missing')), undefined)
  equal(getCommandMap('src/parts/GetKeyBindings/GetKeyBindings.ts'), undefined)
  // virtual file name of a code block in a markdown file
  const codeBlockFilename = fileURLToPath(new URL('../package.json/0_0.ts', import.meta.url))
  equal(getCommandMap(codeBlockFilename), undefined)
})

void test('reads the command map again when the file changed, so an editor session does not use a stale one', () => {
  const root = mkdtempSync(join(tmpdir(), 'command-map-'))
  try {
    const directory = join(root, 'src', 'parts', 'CommandMap')
    const path = join(directory, 'CommandMap.ts')
    const filename = join(root, 'src', 'parts', 'GetKeyBindings', 'GetKeyBindings.ts')
    mkdirSync(directory, { recursive: true })
    // stops the lookup at the temporary package
    writeFileSync(join(root, 'package.json'), '{}\n')
    equal(getCommandMap(filename), undefined)

    writeFileSync(path, `export const commandMap = { 'Explorer.selectNext': selectNext }\n`)
    utimesSync(path, new Date(1_700_000_000_000), new Date(1_700_000_000_000))
    deepEqual(getMethods(filename), ['selectNext'])
    deepEqual(getMethods(filename), ['selectNext'])

    // same size, only the modification time differs
    writeFileSync(path, `export const commandMap = { 'Explorer.selectLast': selectLast }\n`)
    utimesSync(path, new Date(1_700_000_005_000), new Date(1_700_000_005_000))
    deepEqual(getMethods(filename), ['selectLast'])

    // same modification time, only the size differs
    writeFileSync(path, `export const commandMap = { 'Explorer.selectLast': selectLast, 'Explorer.selectAll': selectAll }\n`)
    utimesSync(path, new Date(1_700_000_005_000), new Date(1_700_000_005_000))
    deepEqual(getMethods(filename), ['selectLast', 'selectAll'])

    writeFileSync(path, `export const commandMap = { ...other }\n`)
    equal(getCommandMap(filename), undefined)

    rmSync(path)
    equal(getCommandMap(filename), undefined)
  } finally {
    rmSync(root, { force: true, recursive: true })
  }
})

void test('suggests the closest command within two edits', () => {
  const methods = ['acceptWhenExpression', 'focusNext', 'focusPrevious', 'handleClickAt']
  equal(getClosestMatch('acceptWhenExprssion', methods), 'acceptWhenExpression')
  equal(getClosestMatch('focusNest', methods), 'focusNext')
  equal(getClosestMatch('handleClick', methods), 'handleClickAt')
  equal(getClosestMatch('focusFirst', methods), undefined)
  equal(getClosestMatch('focusNext', []), undefined)
  equal(getClosestMatch('ab', ['cd', 'a']), 'a')
  equal(getClosestMatch('a', ['b']), undefined)
})
