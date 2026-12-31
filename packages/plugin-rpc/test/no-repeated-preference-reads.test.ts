import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-repeated-preference-reads.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

ruleTester.run('no-repeated-preference-reads', rule, {
  invalid: [
    {
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const getSettings = async () => {
  const useChevrons = await RendererWorker.getPreference('explorer.useChevrons')
  const confirmDelete = await RendererWorker.getPreference('explorer.confirmDelete')
  return { useChevrons, confirmDelete }
}`,
      errors: [{ line: 5, messageId: 'noRepeatedPreferenceReads' }],
    },
    {
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const getSettings = async () => {
  return Promise.all([RendererWorker.getPreference('explorer.useChevrons'), RendererWorker.getPreference('explorer.confirmDelete')])
}`,
      errors: [{ line: 4, messageId: 'noRepeatedPreferenceReads' }],
    },
    {
      code: `const load = async (invoke) => {
  const a = await invoke('Preferences.get', 'a')
  const b = await invoke('Preferences.get', 'b')
  const c = await invoke('Preferences.get', 'c')
  return [a, b, c]
}`,
      errors: [
        { line: 3, messageId: 'noRepeatedPreferenceReads' },
        { line: 4, messageId: 'noRepeatedPreferenceReads' },
      ],
    },
    {
      code: `const load = async (applicationId) => {
  const a = await ApplicationRpc.invoke(applicationId, 'Preferences.get', 'a')
  return a + await getPreference('b')
}`,
      errors: [{ line: 3, messageId: 'noRepeatedPreferenceReads' }],
    },
    {
      code: `const load = async () => {
  const a = await Preferences.get('a')
  const b = await Preferences.get('b')
  return [a, b]
}`,
      errors: [{ line: 3, messageId: 'noRepeatedPreferenceReads' }],
    },
  ],
  valid: [
    {
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const getSettings = async () => {
  const [useChevrons, confirmDelete] = await RendererWorker.invoke('Preferences.getMany', ['explorer.useChevrons', 'explorer.confirmDelete'])
  return { useChevrons, confirmDelete }
}`,
    },
    {
      // One single read stays allowed.
      code: `export const getFontSize = async () => {
  const fontSize = await getPreference('editor.fontSize')
  return fontSize
}`,
    },
    {
      // Each function reads once.
      code: `export const getUseChevrons = () => getPreference('explorer.useChevrons')

export const getConfirmDelete = () => getPreference('explorer.confirmDelete')`,
    },
    {
      // A read inside a nested callback belongs to the callback, not to the outer function.
      code: `export const load = async (items) => {
  const confirmDelete = await getPreference('explorer.confirmDelete')
  await Promise.all(items.map(async (item) => getPreference(item)))
  return confirmDelete
}`,
    },
    {
      // Reads in a loop are reported by no-invoke-in-loop, not counted as separate reads here.
      code: `export const load = async (keys) => {
  for (const key of keys) {
    await getPreference(key)
  }
}`,
    },
    {
      code: `export const load = async () => {
  const a = await invoke('Preferences.getAll')
  const b = await invoke('FileSystem.readFile', 'a')
  return [a, b]
}`,
    },
  ],
})
