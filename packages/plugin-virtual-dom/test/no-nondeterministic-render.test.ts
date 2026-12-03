import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-nondeterministic-render.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

ruleTester.run('no-nondeterministic-render', rule, {
  invalid: [
    {
      code: `
export const renderTime = (state) => {
  const now = Date.now()
  return [{ type: VirtualDomElements.Span, childCount: 1 }, text(formatAge(now - state.createdAt))]
}
`,
      errors: [{ data: { call: 'Date.now()' }, messageId: 'noNondeterministicRender' }],
    },
    {
      code: `
function getItemsDom(items) {
  return items.map((item) => ({ type: VirtualDomElements.Div, childCount: 0, id: \`item-\${Math.random()}\` }))
}
`,
      errors: [{ data: { call: 'Math.random()' }, messageId: 'noNondeterministicRender' }],
    },
    {
      code: `
const renderFooter = () => {
  const year = new Date().getFullYear()
  const id = crypto.randomUUID()
  const started = performance.now()
  const label = Date()
  return { type: VirtualDomElements.Footer, childCount: 0 }
}
`,
      errors: [
        { data: { call: 'new Date()' }, messageId: 'noNondeterministicRender' },
        { data: { call: 'crypto.randomUUID()' }, messageId: 'noNondeterministicRender' },
        { data: { call: 'performance.now()' }, messageId: 'noNondeterministicRender' },
        { data: { call: 'Date()' }, messageId: 'noNondeterministicRender' },
      ],
    },
  ],
  valid: [
    {
      code: `
export const handleClick = (state) => {
  return { ...state, clickedAt: Date.now() }
}
export const render = (state) => {
  return [{ type: VirtualDomElements.Span, childCount: 1 }, text(formatAge(state.now - state.clickedAt))]
}
`,
    },
    {
      code: `
const render = (state) => {
  const created = new Date(state.createdAt)
  return { type: VirtualDomElements.Time, childCount: 0, dateTime: created.toISOString() }
}
`,
    },
    {
      code: `
const now = Date.now()
const createId = () => Math.random()
`,
    },
  ],
})
