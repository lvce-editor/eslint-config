import { RuleTester } from 'eslint'
import { fileURLToPath } from 'node:url'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-index-truthiness.ts'

const fixtureRoot = fileURLToPath(new URL('../fixtures/', import.meta.url))
const filename = fileURLToPath(new URL('../fixtures/input.ts', import.meta.url))
const ruleTester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: {
      // Each test supplies different contents for the same fixture filename.
      disallowAutomaticSingleRunInference: true,
      project: './tsconfig.json',
      tsconfigRootDir: fixtureRoot,
    },
  },
})

const prelude = `
interface Reference {
  readonly endColumnIndex?: number
  readonly endOffset?: number
  readonly startColumnIndex?: number
  readonly startOffset?: number
}
interface State {
  readonly activeIndex: number | null
  readonly count: number
  readonly deltaY: number
  readonly focused: boolean
  readonly focusedIndex: number
  readonly hoveredIndex: number | null | undefined
  readonly items: readonly string[]
  readonly offset: number
  readonly selectedIndex?: number
  readonly width: number
}
type Index = number
enum Direction {
  Left,
  Right,
}
declare const state: State
declare const maybeState: State | undefined
declare const reference: Reference
declare const items: readonly string[]
declare const indices: readonly number[]
declare const pairs: readonly (readonly [number, string])[]
declare const item: string
declare const text: string
declare const bytes: Uint8Array
declare const ready: boolean
declare const done: boolean
declare const count: number
declare const width: number
declare const offset: number
declare const position: number
declare const line: number
declare const column: number
declare const row: number
declare const idx: number
declare const focusedIndex: number
declare const fallbackIndex: number
declare const maybeIndex: number | undefined
declare const nullableIndex: number | null
declare const tabIndex: Index
declare const anyIndex: any
declare const unknownIndex: unknown
declare const rawIndex: string
declare const datasetIndex: string | undefined
declare const bigIndex: bigint
declare const flagIndex: 0 | 1
declare const literalIndex: -1 | 0 | 1 | undefined
declare const directionIndex: Direction
declare const useIndex: boolean
declare const searchIndex: Map<string, number>
declare const maybeSearchIndex: Map<string, number> | undefined
declare const indexOrText: number | string
declare const match: RegExpMatchArray
declare const execMatch: RegExpExecArray
declare const findIndex: (list: readonly string[], value: string) => number
declare const findLastIndex: (list: readonly string[], value: string) => number
declare const indexOf: (list: readonly string[], value: string) => number
declare const getIndex: (list: readonly string[], value: string) => number
declare const isValidIndex: (index: number) => boolean
declare const search: (value: string) => number
declare const fuzzy: {
  readonly findIndex: (value: string) => any
  readonly indexOf: (value: string) => boolean
  readonly search: (value: string) => number
}
declare const Arrays: { readonly indexOf: (list: readonly string[], value: string) => number }
declare const use: (...values: readonly unknown[]) => void
`

const wrap = (body: string): string => `${prelude}
export const run = (): unknown => {
  ${body}
}
`

const indexError = (name: string): object => ({
  data: { name },
  messageId: 'indexTruthiness',
})

const optionalError = (name: string, missing = 'undefined'): object => ({
  data: { missing, name },
  messageId: 'optionalIndexTruthiness',
})

const searchError = (method: string): object => ({
  data: { method },
  messageId: 'searchResultTruthiness',
})

ruleTester.run('no-index-truthiness', rule, {
  invalid: [
    // the result of a search is -1 when nothing is found
    {
      code: wrap(`const index = items.indexOf(item)
  if (index) {
    return items[index]
  }
  return undefined`),
      errors: [searchError('indexOf')],
      filename,
    },
    {
      code: wrap(`const index = items.indexOf(item)
  if (!index) {
    return undefined
  }
  return items[index]`),
      errors: [searchError('indexOf')],
      filename,
    },
    {
      code: wrap(`if (items.indexOf(item)) {
    return 1
  }
  return 2`),
      errors: [searchError('indexOf')],
      filename,
    },
    {
      code: wrap(`return !text.indexOf('a')`),
      errors: [searchError('indexOf')],
      filename,
    },
    {
      code: wrap(`return text.lastIndexOf('/') ? 1 : 2`),
      errors: [searchError('lastIndexOf')],
      filename,
    },
    {
      code: wrap(`return items.findIndex((value) => value === item) ? 1 : 2`),
      errors: [searchError('findIndex')],
      filename,
    },
    {
      code: wrap(`return items.findLastIndex((value) => value === item) && item`),
      errors: [searchError('findLastIndex')],
      filename,
    },
    {
      code: wrap(`return bytes.indexOf(0) ? 1 : 2`),
      errors: [searchError('indexOf')],
      filename,
    },
    {
      code: wrap(`if (text.search(/a/)) {
    return 1
  }
  return 2`),
      errors: [searchError('search')],
      filename,
    },
    // search functions that are not methods
    {
      code: wrap(`return findIndex(items, item) ? 1 : 2`),
      errors: [searchError('findIndex')],
      filename,
    },
    {
      code: wrap(`return !indexOf(items, item) || findLastIndex(items, item) ? 1 : 2`),
      errors: [searchError('indexOf'), searchError('findLastIndex')],
      filename,
    },
    {
      code: wrap(`return Arrays.indexOf(items, item) ? 1 : 2`),
      errors: [searchError('indexOf')],
      filename,
    },
    // a constant that holds the result of a search, whatever its name is
    {
      code: wrap(`const colon = text.indexOf(':')
  if (!colon) {
    return text
  }
  return text.slice(0, colon)`),
      errors: [searchError('indexOf')],
      filename,
    },
    {
      code: wrap(`const found = (items.findIndex((value) => value === item))!
  return found ? 1 : 2`),
      errors: [searchError('findIndex')],
      filename,
    },
    {
      code: wrap(`const start = text.search(/[a-z]/)
  return start && text.slice(start)`),
      errors: [searchError('search')],
      filename,
    },
    // a variable that is assigned again is an index because of its name
    {
      code: wrap(`let index = items.indexOf(item)
  index = items.indexOf(item, index + 1)
  return index ? 1 : 2`),
      errors: [indexError('index')],
      filename,
    },
    // names
    {
      code: wrap(`if (!focusedIndex) {
    return state
  }
  return undefined`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`if (state.focusedIndex) {
    return state
  }
  return undefined`),
      errors: [indexError('state.focusedIndex')],
      filename,
    },
    {
      code: wrap(`const index: number = state.focusedIndex
  return index ? 1 : 2`),
      errors: [indexError('index')],
      filename,
    },
    {
      code: wrap(`const { focusedIndex: index } = state
  return index ? 1 : 2`),
      errors: [indexError('index')],
      filename,
    },
    {
      code: wrap(`return tabIndex ? 1 : 2`),
      errors: [indexError('tabIndex')],
      filename,
    },
    {
      code: wrap(`return execMatch.index ? 1 : 2`),
      errors: [indexError('execMatch.index')],
      filename,
    },
    {
      code: wrap(`return state['focusedIndex'] ? 1 : 2`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`class List {
    #index = 0
    index = 0
    isFirst(): boolean {
      return !this.#index || !this.index
    }
  }
  return List`),
      errors: [indexError('this.#index'), indexError('this.index')],
      filename,
    },
    // a default value other than 0
    {
      code: wrap(`const selected = state.selectedIndex || -1
  return selected`),
      errors: [optionalError('state.selectedIndex')],
      filename,
    },
    {
      code: wrap(`return focusedIndex || fallbackIndex`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return focusedIndex || items.length - 1`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return {
    endOffset: reference.endColumnIndex || reference.endOffset,
    startOffset: reference.startColumnIndex || reference.startOffset,
  }`),
      errors: [optionalError('reference.endColumnIndex'), optionalError('reference.startColumnIndex')],
      filename,
    },
    // optional indexes
    {
      code: wrap(`if (maybeIndex) {
    return items[maybeIndex]
  }
  return undefined`),
      errors: [optionalError('maybeIndex')],
      filename,
    },
    {
      code: wrap(`return nullableIndex ? 1 : 2`),
      errors: [optionalError('nullableIndex', 'null')],
      filename,
    },
    {
      code: wrap(`return !state.activeIndex || !state.hoveredIndex`),
      errors: [optionalError('state.activeIndex', 'null'), optionalError('state.hoveredIndex')],
      filename,
    },
    {
      code: wrap(`return maybeState?.focusedIndex ? 1 : 2`),
      errors: [optionalError('maybeState?.focusedIndex')],
      filename,
    },
    {
      code: wrap(`return maybeIndex! ? 1 : 2`),
      errors: [indexError('maybeIndex')],
      filename,
    },
    {
      code: wrap(`return match.index ? 1 : 2`),
      errors: [optionalError('match.index')],
      filename,
    },
    // every kind of condition
    {
      code: wrap(`while (focusedIndex) {
    use()
  }
  do {
    use()
  } while (state.focusedIndex)
  for (; maybeIndex; ) {
    use()
  }
  return undefined`),
      errors: [indexError('focusedIndex'), indexError('state.focusedIndex'), optionalError('maybeIndex')],
      filename,
    },
    {
      code: wrap(`return focusedIndex && items[focusedIndex]`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return !!focusedIndex`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return Boolean(focusedIndex)`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return Boolean(ready && focusedIndex)`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    // the right operand is a condition when the logical expression is one
    {
      code: wrap(`if (ready && focusedIndex) {
    return 1
  }
  return 2`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return ready || done || focusedIndex ? 1 : 2`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return !(ready && (done || focusedIndex))`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return (ready || focusedIndex) && item`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`if (focusedIndex && maybeIndex && state.focusedIndex) {
    return 1
  }
  return 2`),
      errors: [indexError('focusedIndex'), optionalError('maybeIndex'), indexError('state.focusedIndex')],
      filename,
    },
    // the other operands do not decide what happens for index 0
    {
      code: wrap(`return focusedIndex && focusedIndex < items.length ? 1 : 2`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return focusedIndex && focusedIndex >= 0 ? 1 : 2`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return focusedIndex && focusedIndex !== -1 ? 1 : 2`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return !focusedIndex || focusedIndex < 0 || focusedIndex > items.length ? 1 : 2`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return maybeIndex || maybeIndex === -1 ? 1 : 2`),
      errors: [optionalError('maybeIndex')],
      filename,
    },
    {
      code: wrap(`return !maybeIndex && maybeIndex !== -1 ? 1 : 2`),
      errors: [optionalError('maybeIndex')],
      filename,
    },
    {
      code: wrap(`return focusedIndex && fallbackIndex > 0 ? 1 : 2`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return (focusedIndex || ready) && focusedIndex > 0 ? 1 : 2`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`return focusedIndex && (ready || focusedIndex > 0) ? 1 : 2`),
      errors: [indexError('focusedIndex')],
      filename,
    },
    {
      code: wrap(`const index = items.indexOf(item)
  return index && index !== -1 ? 1 : 2`),
      errors: [searchError('indexOf')],
      filename,
    },
    // parameters and loop variables that are not the index of an iteration
    {
      code: wrap(`const isFirst = (index: number): boolean => !index
  return isFirst`),
      errors: [indexError('index')],
      filename,
    },
    {
      code: wrap(`function select(index?: number): number {
    return index ? index : -1
  }
  return select`),
      errors: [optionalError('index')],
      filename,
    },
    {
      code: wrap(`return indices.map((index) => (index ? items[index] : ''))`),
      errors: [indexError('index')],
      filename,
    },
    {
      code: wrap(`return indices.reduce((total, index) => (index ? total + 1 : total), 0)`),
      errors: [indexError('index')],
      filename,
    },
    {
      code: wrap(`for (const index of indices) {
    if (index) {
      use(index)
    }
  }
  return undefined`),
      errors: [indexError('index')],
      filename,
    },
    {
      code: wrap(`for (const [order, index] of indices.entries()) {
    if (index) {
      use(order)
    }
  }
  return undefined`),
      errors: [indexError('index')],
      filename,
    },
    {
      code: wrap(`for (const [index, value] of pairs) {
    if (index) {
      use(value)
    }
  }
  return undefined`),
      errors: [indexError('index')],
      filename,
    },
    {
      code: wrap(`for (const index of indices.values()) {
    if (index) {
      use(index)
    }
  }
  return undefined`),
      errors: [indexError('index')],
      filename,
    },
    {
      code: wrap(`let index = -1
  for (const value of items) {
    index = value === item ? items.indexOf(value) : index
  }
  return index ? 1 : 2`),
      errors: [indexError('index')],
      filename,
    },
    // long expressions are named by their property
    {
      code: wrap(`return maybeState?.items.map((value) => value).length && state.items.at(state.focusedIndex + state.focusedIndex)?.length && state
    .focusedIndex
    ? 1
    : 2`),
      errors: [indexError('focusedIndex')],
      filename,
    },
  ],
  valid: [
    // explicit comparisons
    { code: wrap(`return focusedIndex === -1 || focusedIndex !== 0 || focusedIndex >= 0 || focusedIndex < items.length`), filename },
    { code: wrap(`return maybeIndex !== undefined && maybeIndex === undefined ? nullableIndex == null : nullableIndex != null`), filename },
    { code: wrap(`return items.indexOf(item) !== -1 && text.indexOf('a') === 0 && items.findIndex(Boolean) >= 0`), filename },
    { code: wrap(`return typeof maybeIndex === 'number' && Number.isInteger(focusedIndex) && isValidIndex(focusedIndex)`), filename },
    {
      code: wrap(`const index = items.indexOf(item)
  if (index === -1) {
    return undefined
  }
  return items[index]`),
      filename,
    },
    { code: wrap(`return !(focusedIndex >= 0)`), filename },
    // `??` only replaces a missing index
    { code: wrap(`return (state.selectedIndex ?? -1) + (nullableIndex ?? 0)`), filename },
    { code: wrap(`return (maybeIndex ?? focusedIndex) === 0`), filename },
    // a default value of 0 keeps 0
    { code: wrap(`return (state.selectedIndex || 0) + (focusedIndex || 0) + (maybeState?.focusedIndex || 0)`), filename },
    { code: wrap(`return items.indexOf(item) || 0`), filename },
    // another operand decides what happens for index 0
    { code: wrap(`return focusedIndex && focusedIndex > 0 ? 1 : 2`), filename },
    { code: wrap(`return maybeIndex && maybeIndex >= 1 && ready ? 1 : 2`), filename },
    { code: wrap(`return ready && 0 < focusedIndex && focusedIndex ? 1 : 2`), filename },
    { code: wrap(`return maybeState?.focusedIndex && maybeState.focusedIndex > 0 ? 1 : 2`), filename },
    { code: wrap(`return maybeIndex && maybeIndex! > 0 ? 1 : 2`), filename },
    { code: wrap(`return match.index || match.index === 0 ? 1 : 2`), filename },
    { code: wrap(`return maybeIndex === 0 || maybeIndex || ready ? 1 : 2`), filename },
    { code: wrap(`return maybeIndex || maybeIndex >= 0 || maybeIndex > -1 ? 1 : 2`), filename },
    { code: wrap(`return !maybeIndex && maybeIndex !== 0 ? 1 : 2`), filename },
    { code: wrap(`return !focusedIndex || focusedIndex <= 0 ? 1 : 2`), filename },
    { code: wrap(`return !!focusedIndex && focusedIndex > 0 ? 1 : 2`), filename },
    {
      code: wrap(`const index = items.indexOf(item)
  return index && index > 0 ? 1 : 2`),
      filename,
    },
    // numbers that are not an index
    { code: wrap(`return count && items.length && width ? state.count || state.width : !state.deltaY`), filename },
    { code: wrap(`return offset || position || line || column || row || idx ? !state.offset : !count`), filename },
    { code: wrap(`return indices[0] ? items.length || 1 : Number(text) || 1`), filename },
    // values of another type
    { code: wrap(`return useIndex && state.focused ? !ready : !done`), filename },
    { code: wrap(`return anyIndex || unknownIndex ? !anyIndex : !unknownIndex`), filename },
    { code: wrap(`return rawIndex && datasetIndex ? !rawIndex : !datasetIndex`), filename },
    { code: wrap(`return bigIndex || indexOrText ? 1 : 2`), filename },
    { code: wrap(`return searchIndex && maybeSearchIndex ? !maybeSearchIndex : !maybeState`), filename },
    { code: wrap(`return isValidIndex ? items.indexOf : !items.findIndex`), filename },
    // number literal types and enums are flags
    { code: wrap(`return flagIndex || literalIndex ? !flagIndex : !directionIndex`), filename },
    {
      code: wrap(`const index = 0
  const otherIndex = 1 as const
  return index || otherIndex ? 1 : 2`),
      filename,
    },
    // search functions with another meaning
    { code: wrap(`return fuzzy.search(text) && search(text) ? !fuzzy.search(item) : !search(item)`), filename },
    { code: wrap(`return fuzzy.indexOf(text) || fuzzy.findIndex(text) ? 1 : 2`), filename },
    {
      code: wrap(`const score = fuzzy.search(text)
  const found = fuzzy.indexOf(text)
  return score && found ? 1 : 2`),
      filename,
    },
    // other functions are not followed
    { code: wrap(`return getIndex(items, item) ? 1 : 2`), filename },
    {
      code: wrap(`const found = getIndex(items, item)
  return found ? 1 : 2`),
      filename,
    },
    // a variable that can be assigned again is not known to hold a search result
    {
      code: wrap(`let found = items.indexOf(item)
  found = count
  return found ? 1 : 2`),
      filename,
    },
    // idioms that handle -1 and 0
    { code: wrap(`return items.indexOf(item) + 1 ? ~items.indexOf(item) : -focusedIndex`), filename },
    {
      code: wrap(`let index = items.length
  while (index--) {
    use(index)
  }
  while (--index) {
    use(index)
  }
  return undefined`),
      filename,
    },
    // the index of an iteration is never missing
    { code: wrap(`return items.map((value, index) => (index ? ', ' + value : value))`), filename },
    { code: wrap(`return items.flatMap((value, index) => [...(index ? [', '] : []), value])`), filename },
    {
      code: wrap(`items.forEach(function (value, index) {
    if (!index) {
      return
    }
    use(value)
  })
  return undefined`),
      filename,
    },
    { code: wrap(`return items.reduce((result, value, index) => (index ? result + ', ' + value : value), '')`), filename },
    { code: wrap(`return Array.from({ length: count }, (_, index) => (index ? 1 : 0))`), filename },
    { code: wrap(`return items.filter(((value, index) => index && value))`), filename },
    {
      code: wrap(`for (const [index, value] of items.entries()) {
    if (index) {
      use(value)
    }
  }
  for (const index of items.keys()) {
    use(index ? 1 : 2)
  }
  return undefined`),
      filename,
    },
    {
      code: wrap(`let result = ''
  for (let index = items.length - 1; index; index--) {
    result += items[index]
  }
  return result`),
      filename,
    },
    {
      code: wrap(`let result = ''
  for (let index = 0; index < items.length; index++) {
    if (index) {
      result += ', '
    }
    result += items[index]
  }
  return result`),
      filename,
    },
    // not a condition
    { code: wrap(`return ready && focusedIndex`), filename },
    { code: wrap(`return ready ? focusedIndex : maybeIndex`), filename },
    { code: wrap(`return [focusedIndex, items[focusedIndex], focusedIndex + 1, \`\${focusedIndex}\`, -focusedIndex]`), filename },
    { code: wrap(`return (ready || done) && { index: focusedIndex, selectedIndex: state.selectedIndex }`), filename },
    {
      code: wrap(`const index = items.indexOf(item)
  use(index, state.focusedIndex)
  return index`),
      filename,
    },
    // a local function called \`Boolean\`
    {
      code: wrap(`const Boolean = (value: number): number => value
  return Boolean(focusedIndex)`),
      filename,
    },
    { code: wrap(`return Boolean(focusedIndex, maybeIndex) || Boolean()`), filename },
    // without type information
    {
      code: `
export const run = (items, item, state) => {
  const index = items.indexOf(item)
  if (index || !state.focusedIndex || items.findIndex(Boolean)) {
    return state.selectedIndex || -1
  }
  return index ? 1 : 2
}
`,
      languageOptions: {
        parser: undefined,
        parserOptions: { project: null },
      },
    },
    {
      code: `
declare const focusedIndex: number
declare const items: readonly string[]
export const run = (): unknown => {
  return focusedIndex && items.indexOf('a') ? 1 : 2
}
`,
      languageOptions: {
        parserOptions: { project: null },
      },
    },
  ],
})
