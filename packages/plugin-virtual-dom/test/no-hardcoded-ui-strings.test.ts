// cspell:ignore Ärger
import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-hardcoded-ui-strings.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

ruleTester.run('no-hardcoded-ui-strings', rule, {
  invalid: [
    {
      code: `
const node = {
  type: VirtualDomElements.Button,
  childCount: 0,
  ariaLabel: 'Toggle Replace',
  title: "Close",
}
`,
      errors: [
        { data: { value: 'Toggle Replace' }, messageId: 'noHardcodedUiString' },
        { data: { value: 'Close' }, messageId: 'noHardcodedUiString' },
      ],
    },
    {
      code: `
const node = {
  type: VirtualDomElements.Input,
  childCount: 0,
  placeholder: \`Search \${count} files\`,
}
`,
      errors: [{ data: { value: 'Search  files' }, messageId: 'noHardcodedUiString' }],
    },
    {
      code: `
const node = { type: VirtualDomElements.Text, childCount: 0, text: 'No results found' }
`,
      errors: [{ messageId: 'noHardcodedUiString' }],
    },
    {
      code: `
import { text as t, VirtualDomElements } from '@lvce-editor/virtual-dom-worker'
const nodes = [t('Copy'), t(label)]
`,
      errors: [{ data: { value: 'Copy' }, messageId: 'noHardcodedUiString' }],
    },
    {
      code: `
const node = { type: VirtualDomElements.Img, childCount: 0, alt: 'Ärger' }
`,
      errors: [{ messageId: 'noHardcodedUiString' }],
    },
  ],
  valid: [
    {
      code: `
const node = {
  type: VirtualDomElements.Button,
  childCount: 0,
  ariaLabel: UiStrings.ToggleReplace,
  title: strings.close(),
  className: 'Button ButtonPrimary',
  name: 'Close',
}
`,
    },
    {
      code: `
const node = { type: VirtualDomElements.Text, childCount: 0, text: '×' }
const separator = { type: VirtualDomElements.Text, childCount: 0, text: ' · 42 ' }
`,
    },
    {
      code: `
const options = { ariaLabel: 'Toggle Replace', title: 'Close' }
`,
    },
    {
      code: `
import { text } from './local-text.ts'
const nodes = [text('Copy')]
`,
    },
    {
      code: `
const node = { type: VirtualDomElements.Span, childCount: 0, title: 'GitHub' }
`,
      options: [{ allow: ['GitHub'] }],
    },
  ],
})
