import { RuleTester } from 'eslint'
import * as rule from '../src/rules/prefer-registry-method.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

ruleTester.run('prefer-registry-method', rule, {
  invalid: [
    {
      code: `
import { RendererWorker } from '@lvce-editor/rpc-registry'
const value = await RendererWorker.invoke('Preferences.get', 'editor.fontSize')
`,
      errors: [{ data: { commandId: 'Preferences.get', method: 'getPreference', module: 'RendererWorker' }, messageId: 'preferRegistryMethod' }],
      output: `
import { RendererWorker } from '@lvce-editor/rpc-registry'
const value = await RendererWorker.getPreference('editor.fontSize')
`,
    },
    {
      code: `
import { RendererWorker as Renderer } from '@lvce-editor/rpc-registry'
await Renderer.invoke('ContextMenu.show', x, y, menuId, extra)
`,
      errors: [{ data: { commandId: 'ContextMenu.show', method: 'showContextMenu', module: 'RendererWorker' }, messageId: 'preferRegistryMethod' }],
      output: `
import { RendererWorker as Renderer } from '@lvce-editor/rpc-registry'
await Renderer.showContextMenu(x, y, menuId, extra)
`,
    },
    {
      code: `
import * as Registry from '@lvce-editor/rpc-registry'
await Registry.RendererWorker.invoke(\`Preferences.get\`, key)
`,
      errors: [{ messageId: 'preferRegistryMethod' }],
      output: `
import * as Registry from '@lvce-editor/rpc-registry'
await Registry.RendererWorker.getPreference(key)
`,
    },
    {
      code: `
import { RendererWorker } from '@lvce-editor/rpc-registry'
await RendererWorker.invoke('Preferences.get', /* font size */ key)
`,
      errors: [{ messageId: 'preferRegistryMethod' }],
      output: null,
    },
  ],
  valid: [
    `
import { RendererWorker } from '@lvce-editor/rpc-registry'
await RendererWorker.invoke('Preferences.get')
await RendererWorker.invoke('Preferences.get', key, extra)
await RendererWorker.invoke('Preferences.get', ...args)
await RendererWorker.invoke('ContextMenu.show', x, y)
await RendererWorker.invoke('Some.unknownCommand', key)
await RendererWorker.invoke(commandId, key)
await RendererWorker?.invoke('Preferences.get', key)
await RendererWorker.invokeAndTransfer('Preferences.get', key)
`,
    `
import * as RendererWorker from '../RendererWorker/RendererWorker.ts'
await RendererWorker.invoke('Preferences.get', key)
`,
    `
const RendererWorker = createRpc()
await RendererWorker.invoke('Preferences.get', key)
`,
    `
import { EditorWorker } from '@lvce-editor/rpc-registry'
await EditorWorker.invoke('Preferences.get', key)
`,
  ],
})
