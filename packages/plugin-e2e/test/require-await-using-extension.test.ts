import { RuleTester } from 'eslint'
import * as rule from '../src/rules/require-await-using-extension.ts'

const ruleTester = new RuleTester({ languageOptions: { ecmaVersion: 'latest', sourceType: 'module' } })

ruleTester.run('require-await-using-extension', rule, {
  invalid: [
    {
      code: `export const test = async () => { await Extension.addWebExtension(uri) }`,
      errors: [{ messageId: 'awaitUsing' }],
      output: `export const test = async () => { await using _extension = await Extension.addWebExtension(uri) }`,
    },
    {
      code: `export const test = async () => {
  await Extension.addNodeExtension(uri);
}`,
      errors: [{ messageId: 'awaitUsing' }],
      output: `export const test = async () => {
  await using _extension = await Extension.addNodeExtension(uri);
}`,
    },
    {
      code: `export const test = async () => {
  await Extension.addWebExtension(first)
  await Extension.addWebExtension(second)
}`,
      errors: [{ messageId: 'awaitUsing' }, { messageId: 'awaitUsing' }],
      output: `export const test = async () => {
  await using _extension = await Extension.addWebExtension(first)
  await using _extension2 = await Extension.addWebExtension(second)
}`,
    },
    {
      code: `export const test = async () => {
  const _extension = 'taken'
  await Extension.addWebExtension(uri)
}`,
      errors: [{ messageId: 'awaitUsing' }],
      output: `export const test = async () => {
  const _extension = 'taken'
  await using _extension2 = await Extension.addWebExtension(uri)
}`,
    },
    {
      code: `export const test = async () => {
  const extension = await Extension.addWebExtension(uri)
}`,
      errors: [{ messageId: 'awaitUsing' }],
      output: `export const test = async () => {
  await using extension = await Extension.addWebExtension(uri)
}`,
    },
    {
      code: `export const test = async () => {
  using extension = await Extension.addWebExtension(uri)
}`,
      errors: [{ messageId: 'awaitUsing' }],
      output: `export const test = async () => {
  await using extension = await Extension.addWebExtension(uri)
}`,
    },
    {
      code: `export const test = async () => {
  let extension = await Extension.addWebExtension(uri)
}`,
      errors: [{ messageId: 'awaitUsing' }],
      output: null,
    },
    {
      code: `export const test = async () => {
  const first = await Extension.addWebExtension(uri), second = 1
}`,
      errors: [{ messageId: 'awaitUsing' }],
      output: null,
    },
    {
      code: `export const test = async () => {
  const { id } = await Extension.addWebExtension(uri)
}`,
      errors: [{ messageId: 'awaitUsing' }],
      output: null,
    },
    {
      code: `export const test = async () => {
  Extension.addWebExtension(uri)
}`,
      errors: [{ messageId: 'awaitUsing' }],
      output: null,
    },
    {
      code: `export const test = async () => {
  await using extension = Extension.addWebExtension(uri)
}`,
      errors: [{ messageId: 'awaitUsing' }],
      output: null,
    },
    {
      code: `export const test = async () => {
  const extension = Extension.addWebExtension(uri)
}`,
      errors: [{ messageId: 'awaitUsing' }],
      output: null,
    },
    {
      code: `export const test = async () => {
  await Promise.all([Extension.addWebExtension(first), Extension.addWebExtension(second)])
}`,
      errors: [{ messageId: 'awaitUsing' }, { messageId: 'awaitUsing' }],
      output: null,
    },
    {
      code: `export const test = async () => {
  if (enabled) {
    await Extension.addWebExtension(uri)
  }
}`,
      errors: [{ messageId: 'awaitUsing' }],
      output: null,
    },
    {
      code: `export const test = async () => {
  for (const uri of uris) {
    await Extension.addWebExtension(uri)
  }
}`,
      errors: [{ messageId: 'awaitUsing' }],
      output: null,
    },
    {
      code: `export const test = async () => {
  expect(await Extension.addWebExtension(uri)).toBeDefined()
}`,
      errors: [{ messageId: 'awaitUsing' }],
      output: null,
    },
  ],
  valid: [
    {
      code: `export const test = async () => { await using _extension = await Extension.addWebExtension(uri) }`,
    },
    {
      code: `export const test = async () => {
  await using _extension = await Extension.addNodeExtension(uri)
}`,
    },
    {
      code: `export const test = async () => {
  if (enabled) {
    await using _extension = await Extension.addWebExtension(uri)
  }
}`,
    },
    {
      code: `export const test = async () => {
  await using first = await Extension.addWebExtension(one), second = await Extension.addWebExtension(two)
}`,
    },
    {
      code: `export const test = async () => {
  await using _extension = await Extension.addWebExtension(uri)
  await Extension.shouldHaveName(_extension, 'name')
}`,
    },
    {
      code: `export const test = async () => {
  await Extension.activate(uri)
}`,
    },
    {
      code: `export const test = async () => {
  const name = await Extension.getName(uri)
}`,
    },
  ],
})
