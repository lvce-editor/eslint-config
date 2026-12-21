import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-conditional-aria-attribute.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('no-conditional-aria-attribute', rule, {
  invalid: [
    {
      code: `
const dom = {
  type: VirtualDomElements.Button,
  ariaLabel,
  childCount: 1,
  ...(disabled && { ariaDisabled: true, disabled: true }),
}
`,
      errors: [
        {
          data: { attribute: 'aria-disabled', name: 'ariaDisabled' },
          messageId: 'noConditionalAriaAttribute',
        },
      ],
    },
    {
      // lvce-editor/codex#198, before the fix
      code: `
export const iconButton = (name: string, label: string, className: string, disabled = false): TreeNode =>
  element(VirtualDomElements.Button, className, [span('ClaudeVisuallyHidden', label)], {
    ariaLabel: label,
    name,
    onClick: 'handleClick',
    title: label,
    // Only disabled buttons get the attributes, so other icon buttons stay unchanged.
    ...(disabled && { ariaDisabled: true, disabled: true }),
  })
`,
      errors: [
        {
          data: { attribute: 'aria-disabled', name: 'ariaDisabled' },
          messageId: 'noConditionalAriaAttribute',
        },
      ],
    },
    {
      code: `
const dom = {
  childCount: 0,
  type: VirtualDomElements.Div,
  ...(expanded ? { ariaExpanded: true } : {}),
}
`,
      errors: [
        {
          data: { attribute: 'aria-expanded', name: 'ariaExpanded' },
          messageId: 'noConditionalAriaAttribute',
        },
      ],
    },
    {
      code: `
const dom = {
  childCount: 0,
  type: 4,
  ...(selected ? { ariaSelected: true, ariaCurrent: 'page' } : { ariaSelected: false }),
}
`,
      errors: [
        {
          data: { attribute: 'aria-current', name: 'ariaCurrent' },
          messageId: 'noConditionalAriaAttribute',
        },
      ],
    },
    {
      code: `
const dom = {
  childCount: 0,
  type: VirtualDomElements.Div,
  ...(checked ? { ariaChecked: true } : pressed && { ariaPressed: true }),
}
`,
      errors: [
        {
          data: { attribute: 'aria-checked', name: 'ariaChecked' },
          messageId: 'noConditionalAriaAttribute',
        },
        {
          data: { attribute: 'aria-pressed', name: 'ariaPressed' },
          messageId: 'noConditionalAriaAttribute',
        },
      ],
    },
    {
      // board-view-worker
      code: `
const dom = [
  {
    className: 'BoardBreadcrumbOverview',
    name: 'board-overview',
    ...(overviewDisabled ? { ariaDisabled: true } : { href: '#', onClick: 'handleClick' }),
    childCount: 1,
    type: VirtualDomElements.A,
  },
]
`,
      errors: [
        {
          data: { attribute: 'aria-disabled', name: 'ariaDisabled' },
          messageId: 'noConditionalAriaAttribute',
        },
      ],
    },
    {
      code: `
const dom = Dom.node(VirtualDomElements.Button, { className, ...(hasLabel ? { ariaLabel: label } : undefined) }, [])
`,
      errors: [
        {
          data: { attribute: 'aria-label', name: 'ariaLabel' },
          messageId: 'noConditionalAriaAttribute',
        },
      ],
    },
  ],
  valid: [
    {
      // Optional helper arguments that are forwarded: presence is fixed per call site.
      code: `
export const button = (name, label, className, options = {}, pressed) => [
  {
    className,
    ...(options.ariaLabel && { ariaLabel: options.ariaLabel }),
    ...(typeof options.ariaExpanded === 'boolean' && {
      ariaExpanded: options.ariaExpanded,
    }),
    ...(pressed !== undefined && { ariaPressed: pressed }),
    ...(ariaHasPopup ? { ariaHasPopup } : {}),
    name,
    childCount: 1,
    type: VirtualDomElements.Button,
  },
  text(label),
]
`,
    },
    {
      // lvce-editor/codex#198, after the fix
      code: `
export const iconButton = (name: string, label: string, className: string, disabled = false): TreeNode =>
  element(VirtualDomElements.Button, className, [span('ClaudeVisuallyHidden', label)], {
    // Always set aria-disabled explicitly.
    ariaDisabled: disabled,
    ariaLabel: label,
    name,
    onClick: 'handleClick',
    title: label,
    ...(disabled && { disabled: true }),
  })
`,
    },
    {
      code: `
const dom = {
  ariaDisabled: disabled,
  childCount: 1,
  type: VirtualDomElements.Button,
}
`,
    },
    {
      // Props the renderer maps to their attribute name on removal.
      code: `
const dom = {
  childCount: 0,
  type: VirtualDomElements.Input,
  ...(invalid && { ariaInvalid: 'true', ariaDescribedBy: errorId }),
  ...(focusedId ? { ariaActivedescendant: focusedId, ariaControls: listId, ariaOwns: listId, ariaLabelledBy: labelId } : {}),
}
`,
    },
    {
      // Hyphenated attribute names are removed by their own name.
      code: `
const dom = {
  childCount: 0,
  type: VirtualDomElements.Div,
  ...(disabled && { 'aria-disabled': 'true' }),
}
`,
    },
    {
      // Set in both branches, never dropped.
      code: `
const dom = {
  childCount: 0,
  type: VirtualDomElements.Div,
  ...(expanded ? { ariaExpanded: true } : { ariaExpanded: false }),
}
`,
    },
    {
      // A default next to the spread keeps the prop present.
      code: `
const dom = {
  ariaSelected: false,
  childCount: 0,
  type: VirtualDomElements.Div,
  ...(selected && { ariaSelected: true }),
}
`,
    },
    {
      // Unconditional spread.
      code: `
const dom = {
  childCount: 0,
  type: VirtualDomElements.Div,
  ...{ ariaExpanded: expanded },
  ...getAriaProps(expanded),
}
`,
    },
    {
      // Not a virtual-dom node.
      code: `
const options = {
  name,
  ...(disabled && { ariaDisabled: true }),
}
`,
    },
    {
      code: `
const result = element(first, { ...(disabled && { ariaDisabled: true }) })
`,
    },
    {
      // Non-aria props are removed by their own (case-insensitive) attribute name.
      code: `
const dom = {
  childCount: 0,
  type: VirtualDomElements.Button,
  ...(disabled && { disabled: true, tabIndex: -1, role: 'none' }),
}
`,
    },
  ],
})
