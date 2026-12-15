import { RuleTester } from 'eslint'
import * as rule from '../src/rules/prefer-should-have-helper.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

const fileError = {
  data: { getter: 'FileSystem.readFile', helper: 'FileSystem.shouldHaveFile' },
  messageId: 'preferShouldHaveHelper',
}

const textError = {
  data: { getter: 'Editor.getText', helper: 'Editor.shouldHaveText' },
  messageId: 'preferShouldHaveHelper',
}

const selectionsError = {
  data: { getter: 'Editor.getSelections', helper: 'Editor.shouldHaveSelections' },
  messageId: 'preferShouldHaveHelper',
}

ruleTester.run('prefer-should-have-helper', rule, {
  invalid: [
    {
      code: `
export const test = async ({ FileSystem }) => {
  const content = await FileSystem.readFile(uri)
  if (content !== 'expected') {
    throw new Error(\`unexpected \${content}\`)
  }
}
`,
      errors: [fileError],
      output: `
export const test = async ({ FileSystem }) => {
  await FileSystem.shouldHaveFile(uri, 'expected')
}
`,
    },
    {
      code: `
export const test = async ({ Editor }) => {
  const text = await Editor.getText()
  if ('a' != text) throw new Error('wrong text')
}
`,
      errors: [textError],
      output: `
export const test = async ({ Editor }) => {
  await Editor.shouldHaveText('a')
}
`,
    },
    {
      code: `
export const test = async ({ Editor }) => {
  const text = await Editor.getText()
  if (!(text === expected)) {
    throw new Error('wrong text')
  }
}
`,
      errors: [textError],
      output: `
export const test = async ({ Editor }) => {
  await Editor.shouldHaveText(expected)
}
`,
    },
    {
      code: `
export const test = async (api) => {
  const content = await api.FileSystem.readFile(\`\${tmpDir}/a.txt\`)
  if (JSON.stringify(content) !== JSON.stringify(expected)) {
    throw new Error('wrong content')
  }
}
`,
      errors: [fileError],
      output: `
export const test = async (api) => {
  await api.FileSystem.shouldHaveFile(\`\${tmpDir}/a.txt\`, expected)
}
`,
    },
    {
      code: `
export const test = async ({ Editor }) => {
  const selections = await Editor.getSelections()
  if (JSON.stringify(selections) !== JSON.stringify(new Uint32Array([0, 0, 0, 0]))) {
    throw new Error('wrong selections')
  }
}
`,
      errors: [selectionsError],
      output: `
export const test = async ({ Editor }) => {
  await Editor.shouldHaveSelections(new Uint32Array([0, 0, 0, 0]))
}
`,
    },
    {
      code: `
export const test = async ({ FileSystem }) => {
  if ((await FileSystem.readFile(uri)) !== original) throw new Error('Cancel must not write')
}
`,
      errors: [fileError],
      output: `
export const test = async ({ FileSystem }) => {
  await FileSystem.shouldHaveFile(uri, original)
}
`,
    },
    {
      // the variable is reused: report without fix
      code: `
export const test = async ({ FileSystem }) => {
  const content = await FileSystem.readFile(uri)
  if (content !== 'a') {
    throw new Error('wrong content')
  }
  if (content !== 'b') {
    throw new Error('wrong content')
  }
}
`,
      errors: [fileError],
      output: null,
    },
    {
      // else branch: report without fix
      code: `
export const test = async ({ Editor }) => {
  const text = await Editor.getText()
  if (text !== 'a') {
    throw new Error('wrong text')
  } else {
    console.log('ok')
  }
}
`,
      errors: [textError],
      output: null,
    },
    {
      // other statements in the throwing branch: report without fix
      code: `
export const test = async ({ Editor }) => {
  const text = await Editor.getText()
  if (text !== 'a') {
    console.log(text)
    throw new Error('wrong text')
  }
}
`,
      errors: [textError],
      output: null,
    },
    {
      // statements between the read and the check: report without fix
      code: `
export const test = async ({ Editor }) => {
  const text = await Editor.getText()
  await Editor.undo()
  if (text !== 'a') {
    throw new Error('wrong text')
  }
}
`,
      errors: [textError],
      output: null,
    },
    {
      // selections compared with something other than a Uint32Array: report without fix
      code: `
export const test = async ({ Editor }) => {
  const selections = await Editor.getSelections()
  if (JSON.stringify(selections) !== JSON.stringify(expected)) {
    throw new Error('wrong selections')
  }
}
`,
      errors: [selectionsError],
      output: null,
    },
    {
      // the earlier read is the baseline, only the later read is reported
      code: `
const originalText = await Editor.getText()
await Editor.undo()
if ((await Editor.getText()) !== originalText) {
  throw new Error('text changed')
}
`,
      errors: [textError],
      output: `
const originalText = await Editor.getText()
await Editor.undo()
await Editor.shouldHaveText(originalText)
`,
    },
    {
      code: `
const before = await FileSystem.readFile(a)
const after = await FileSystem.readFile(b)
if (after !== before) {
  throw new Error('different')
}
`,
      errors: [{ ...fileError, line: 3 }],
      output: `
const before = await FileSystem.readFile(a)
await FileSystem.shouldHaveFile(b, before)
`,
    },
  ],
  valid: [
    {
      // compared against another awaited value: the variable may be the baseline
      code: `
const content = await FileSystem.readFile(uri)
if (content !== (await getExpected())) {
  throw new Error('wrong content')
}
`,
    },
    {
      code: `await FileSystem.shouldHaveFile(uri, 'expected')`,
    },
    {
      // not an exact equality check
      code: `
const text = await Editor.getText()
if (!text.includes('a')) {
  throw new Error('wrong text')
}
`,
    },
    {
      // throws when the values are equal
      code: `
const text = await Editor.getText()
if (text === 'a') {
  throw new Error('text must change')
}
`,
    },
    {
      // the value is used for something else
      code: `
const text = await Editor.getText()
if (text !== 'a') {
  throw new Error('wrong text')
}
await Editor.setText(text)
`,
    },
    {
      // the branch does not throw
      code: `
const text = await Editor.getText()
if (text !== 'a') {
  console.log('different')
}
`,
    },
    {
      // individual items are compared
      code: `
const selections = await Editor.getSelections()
if (selections[0] !== 0 || selections[1] !== 0) {
  throw new Error('wrong selections')
}
`,
    },
    {
      // getter without a retrying helper
      code: `
const dirents = await FileSystem.readDir(uri)
if (JSON.stringify(dirents) !== JSON.stringify(expected)) {
  throw new Error('wrong dirents')
}
`,
    },
    {
      code: `
let text = await Editor.getText()
if (text !== 'a') {
  throw new Error('wrong text')
}
`,
    },
    {
      code: `
const text = Editor.getText()
if (text !== 'a') {
  throw new Error('wrong text')
}
`,
    },
  ],
})
