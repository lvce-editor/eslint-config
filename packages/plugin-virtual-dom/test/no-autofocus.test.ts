import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-autofocus.ts'

const ruleTester = new RuleTester({ languageOptions: { ecmaVersion: 'latest', sourceType: 'module' } })

ruleTester.run('no-autofocus', rule, {
  invalid: [
    {
      code: `const node = { autofocus: true, childCount: 0, type: VirtualDomElements.Input }`,
      errors: [{ messageId: 'noAutofocus' }],
    },
    {
      code: `const node = { 'autofocus': focused, childCount: 0, type: VirtualDomElements.TextArea }`,
      errors: [{ messageId: 'noAutofocus' }],
    },
    {
      code: `const node = { autofocus, type: VirtualDomElements.Input }`,
      errors: [{ messageId: 'noAutofocus' }],
    },
    {
      code: `export const getSearchFieldVirtualDom = (name, placeholder, onInput, autofocus = false, ariaDescribedBy = '') => {
  return [
    {
      autocapitalize: 'off',
      autocorrect: 'off',
      childCount: 0,
      className: 'MultilineInputBox',
      name,
      onInput,
      placeholder,
      spellcheck: false,
      type: VirtualDomElements.TextArea,
      ...(autofocus && { autofocus: true }),
      ...(ariaDescribedBy && { ariaDescribedBy }),
    },
  ]
}`,
      errors: [{ line: 13, messageId: 'noAutofocus' }],
    },
    {
      code: `const node = { childCount: 0, type: VirtualDomElements.Input, ...(focused ? { autofocus: true } : {}) }`,
      errors: [{ messageId: 'noAutofocus' }],
    },
    {
      code: `const node = { childCount: 0, type: VirtualDomElements.Input, ...(focused ? {} : visible && { autofocus: true }) }`,
      errors: [{ messageId: 'noAutofocus' }],
    },
    {
      code: `const node = { childCount: 0, type: VirtualDomElements.Input, ...{ autofocus: true } }`,
      errors: [{ messageId: 'noAutofocus' }],
    },
    {
      code: `const usernameInputNode = {
  autocomplete: 'username',
  autoFocus: true,
  childCount: 0,
  className: loginInputClassName,
  name: 'username',
  required: true,
  type: VirtualDomElements.Input,
}`,
      errors: [{ line: 3, messageId: 'noAutoFocusProperty' }],
    },
    {
      code: `const node = { childCount: 0, type: VirtualDomElements.Input, ...(focused && { autoFocus: true }) }`,
      errors: [{ messageId: 'noAutoFocusProperty' }],
    },
  ],
  valid: [
    `export const getSearchFieldVirtualDom = (name, placeholder, onInput, ariaDescribedBy = '') => {
  return [
    {
      autocapitalize: 'off',
      autocorrect: 'off',
      childCount: 0,
      className: 'MultilineInputBox',
      name,
      onInput,
      placeholder,
      spellcheck: false,
      type: VirtualDomElements.TextArea,
      ...(ariaDescribedBy && { ariaDescribedBy }),
    },
  ]
}`,
    `const node = { autofocus: false, childCount: 0, type: VirtualDomElements.Input }`,
    `const node = { childCount: 0, type: VirtualDomElements.Input, ...(focused && { autofocus: false }) }`,
    `const options = { autofocus: true }`,
    `const options = { autoFocus: true, type: 'text' }`,
    `const options = { ...(focused && { autofocus: true }) }`,
    `const node = { childCount: 0, [autofocus]: true, type: VirtualDomElements.Input }`,
    `const node = { autocomplete: 'off', autocapitalize: 'off', childCount: 0, type: VirtualDomElements.Input }`,
    `const node = { childCount: 0, type: VirtualDomElements.Input, ...getProps({ autofocus: true }) }`,
    `const node = { childCount: 1, type: VirtualDomElements.Div, props: { autofocus: true } }`,
  ],
})
